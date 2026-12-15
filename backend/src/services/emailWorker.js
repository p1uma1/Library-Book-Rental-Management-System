import EmailJob from "../models/EmailJob.js";
import Order from "../models/Order.js";
import { sendOrderConfirmation } from "./emailService.js";

export const MAX_EMAIL_ATTEMPTS = 5;
export const BASE_RETRY_DELAY_MS = 60 * 1000; // 1 minute
export const WORKER_INTERVAL_MS =
    Number(process.env.EMAIL_WORKER_INTERVAL_MS) || 30 * 1000;
export const PROCESSING_TIMEOUT_MS =
    Number(process.env.EMAIL_PROCESSING_TIMEOUT_MS) || 5 * 60 * 1000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PERMANENT_ERROR_CODES = new Set(["EENVELOPE", "EADDRESS"]);

let workerTimer = null;
let isBatchRunning = false;

/**
 * Exponential backoff delays after failed attempts:
 * Attempt 1 fails -> wait 1 min (Attempt 2)
 * Attempt 2 fails -> wait 2 min (Attempt 3)
 * Attempt 3 fails -> wait 4 min (Attempt 4)
 * Attempt 4 fails -> wait 8 min (Attempt 5)
 * Attempt 5 fails -> permanent failure (null)
 */
export function getNextRetryDelayMs(failedAttempts) {
    if (failedAttempts < 1 || failedAttempts >= MAX_EMAIL_ATTEMPTS) {
        return null;
    }
    return BASE_RETRY_DELAY_MS * 2 ** (failedAttempts - 1);
}

export function isPermanentEmailError(error) {
    if (!error) return false;

    if (error.isPermanent === true) {
        return true;
    }

    if (
        typeof error.responseCode === "number" &&
        error.responseCode >= 500 &&
        error.responseCode < 600
    ) {
        return true;
    }

    if (error.code && PERMANENT_ERROR_CODES.has(error.code)) {
        return true;
    }

    return false;
}

export async function recoverStaleProcessingJobs(now = new Date()) {
    const staleBefore = new Date(now.getTime() - PROCESSING_TIMEOUT_MS);

    // Jobs that already hit max attempts before crashing become permanently failed
    await EmailJob.updateMany(
        {
            status: "processing",
            processingStartedAt: { $lte: staleBefore },
            attempts: { $gte: MAX_EMAIL_ATTEMPTS }
        },
        {
            $set: {
                status: "failed",
                processingStartedAt: null,
                lastError: "Processing timed out after maximum attempts"
            }
        }
    );

    // Jobs with remaining attempts return to pending for immediate retry
    await EmailJob.updateMany(
        {
            status: "processing",
            processingStartedAt: { $lte: staleBefore },
            attempts: { $lt: MAX_EMAIL_ATTEMPTS }
        },
        {
            $set: {
                status: "pending",
                nextRetryAt: now,
                processingStartedAt: null,
                lastError: "Recovered after processing timeout"
            }
        }
    );
}

async function claimNextEmailJob(now = new Date()) {
    return EmailJob.findOneAndUpdate(
        {
            status: "pending",
            nextRetryAt: { $lte: now }
        },
        {
            $set: {
                status: "processing",
                processingStartedAt: now
            },
            $inc: { attempts: 1 }
        },
        {
            sort: { nextRetryAt: 1, createdAt: 1 },
            new: true
        }
    );
}

async function claimEmailJobByOrderId(orderId, now = new Date()) {
    return EmailJob.findOneAndUpdate(
        {
            orderId,
            status: "pending",
            nextRetryAt: { $lte: now }
        },
        {
            $set: {
                status: "processing",
                processingStartedAt: now
            },
            $inc: { attempts: 1 }
        },
        { new: true }
    );
}

async function executeClaimedJob(job) {
    try {
        const order = await Order.findById(job.orderId).lean();
        if (!order) {
            const missingOrderError = new Error(
                `Order ${job.orderId.toString()} not found`
            );
            missingOrderError.isPermanent = true;
            throw missingOrderError;
        }

        if (!order.userEmail || !EMAIL_REGEX.test(order.userEmail)) {
            const invalidRecipientError = new Error(
                `Invalid recipient email address: "${order.userEmail || ""}"`
            );
            invalidRecipientError.isPermanent = true;
            throw invalidRecipientError;
        }

        await sendOrderConfirmation(order);

        await EmailJob.updateOne(
            { _id: job._id },
            {
                $set: {
                    status: "sent",
                    sentAt: new Date(),
                    processingStartedAt: null,
                    lastError: null
                }
            }
        );

        return true;
    } catch (error) {
        const errorMessage = error?.message || "Unknown email delivery error";
        const permanent = isPermanentEmailError(error);
        const delayMs = permanent ? null : getNextRetryDelayMs(job.attempts);

        if (permanent || delayMs === null) {
            await EmailJob.updateOne(
                { _id: job._id },
                {
                    $set: {
                        status: "failed",
                        processingStartedAt: null,
                        lastError: errorMessage
                    }
                }
            );
            console.error(
                `[EmailWorker] Permanently failed job ${job._id.toString()} (order ${job.orderId.toString()}, attempt ${job.attempts}): ${errorMessage}`
            );
        } else {
            const nextRetryAt = new Date(Date.now() + delayMs);
            await EmailJob.updateOne(
                { _id: job._id },
                {
                    $set: {
                        status: "pending",
                        nextRetryAt,
                        processingStartedAt: null,
                        lastError: errorMessage
                    }
                }
            );
            console.warn(
                `[EmailWorker] Failed attempt ${job.attempts}/${MAX_EMAIL_ATTEMPTS} for order ${job.orderId.toString()}; retrying at ${nextRetryAt.toISOString()}: ${errorMessage}`
            );
        }

        return false;
    }
}

export async function processEmailJobForOrder(orderId) {
    const job = await claimEmailJobByOrderId(orderId);
    if (!job) {
        return false;
    }
    return executeClaimedJob(job);
}

export async function processPendingEmails() {
    if (isBatchRunning) {
        return;
    }

    isBatchRunning = true;
    try {
        await recoverStaleProcessingJobs();

        while (true) {
            const job = await claimNextEmailJob();
            if (!job) {
                break;
            }
            await executeClaimedJob(job);
        }
    } catch (error) {
        console.error("[EmailWorker] Batch processing error:", error.message);
    } finally {
        isBatchRunning = false;
    }
}

export function startEmailWorker() {
    if (workerTimer) {
        return workerTimer;
    }

    workerTimer = setInterval(processPendingEmails, WORKER_INTERVAL_MS);
    if (typeof workerTimer.unref === "function") {
        workerTimer.unref();
    }

    // Run once at startup to recover or process any pending jobs left from before restart
    processPendingEmails();

    console.log(
        `Email worker started (interval: ${WORKER_INTERVAL_MS}ms, timeout: ${PROCESSING_TIMEOUT_MS}ms)`
    );
    return workerTimer;
}

export function stopEmailWorker() {
    if (workerTimer) {
        clearInterval(workerTimer);
        workerTimer = null;
    }
}
