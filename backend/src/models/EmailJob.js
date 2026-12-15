import mongoose from "mongoose";

export const EMAIL_JOB_STATUSES = [
    "pending",
    "processing",
    "sent",
    "failed"
];

const emailJobSchema = new mongoose.Schema(
    {
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true
        },

        status: {
            type: String,
            enum: EMAIL_JOB_STATUSES,
            required: true,
            default: "pending"
        },

        attempts: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
            validate: Number.isSafeInteger
        },

        nextRetryAt: {
            type: Date,
            required: true,
            default: Date.now
        },

        processingStartedAt: {
            type: Date,
            default: null
        },

        lastError: {
            type: String,
            default: null
        },

        sentAt: {
            type: Date,
            default: null
        },

        createdAt: {
            type: Date,
            required: true,
            default: Date.now
        }
    },
    {
        collection: "emailJobs"
    }
);

emailJobSchema.index({
    status: 1,
    nextRetryAt: 1
});

emailJobSchema.index(
    { orderId: 1 },
    { unique: true }
);

export default mongoose.model("EmailJob", emailJobSchema);
