import mongoose from "mongoose";
import Book from "../models/Book.js";
import Cart from "../models/Cart.js";
import EmailJob from "../models/EmailJob.js";
import Order from "../models/Order.js";
import {
    RENTAL_DURATION_DAYS,
    RENTAL_FEE_PER_BOOK
} from "../constants/bookConstants.js";
import { AppError } from "../utils/AppError.js";
import { processEmailJobForOrder } from "./emailWorker.js";

function roundCurrency(amount) {
    return Number(amount.toFixed(2));
}

function addDays(date, days) {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
}

export function serializeOrder(orderDoc) {
    const order =
        typeof orderDoc.toObject === "function"
            ? orderDoc.toObject()
            : orderDoc;

    return {
        id: order._id.toString(),
        _id: order._id,
        userId: order.userId.toString(),
        userName: order.userName,
        userEmail: order.userEmail,
        items: order.items.map((item) => ({
            bookId: item.bookId.toString(),
            title: item.title,
            author: item.author,
            category: item.category,
            coverImageId: item.coverImageId,
            coverUrl: `/api/books/${item.bookId.toString()}/cover`,
            format: item.format,
            quantity: item.quantity,
            feePerCopy: item.feePerCopy,
            lineFee: roundCurrency(item.quantity * item.feePerCopy)
        })),
        totalCopies: order.totalCopies,
        totalFee: order.totalFee,
        orderDate: order.orderDate,
        dueDate: order.dueDate
    };
}

export async function checkoutCart(user) {
    // 1. Pre-check cart before starting a transaction
    const existingCart = await Cart.findOne({ userId: user._id }).lean();
    if (!existingCart || !existingCart.items || existingCart.items.length === 0) {
        throw new AppError(400, "Your cart is empty");
    }

    // 2. Execute inventory decrement, order creation, and cart clearing atomically
    const session = await mongoose.startSession();
    let createdOrder = null;

    try {
        await session.withTransaction(async () => {
            const cart = await Cart.findOne({ userId: user._id }).session(session);
            if (!cart || !cart.items || cart.items.length === 0) {
                throw new AppError(400, "Your cart is empty");
            }

            // Sort items deterministically to reduce lock contention across concurrent checkouts
            const sortedItems = [...cart.items].sort((a, b) => {
                const keyA = `${a.bookId.toString()}:${a.format}`;
                const keyB = `${b.bookId.toString()}:${b.format}`;
                return keyA.localeCompare(keyB);
            });

            const uniqueBookIds = [
                ...new Set(sortedItems.map((item) => item.bookId.toString()))
            ];
            const books = await Book.find({ _id: { $in: uniqueBookIds } }).session(
                session
            );
            const bookMap = new Map(
                books.map((book) => [book._id.toString(), book])
            );

            const orderItems = [];
            let totalCopies = 0;

            for (const item of sortedItems) {
                const bookIdStr = item.bookId.toString();
                const book = bookMap.get(bookIdStr);
                if (!book) {
                    throw new AppError(
                        404,
                        "One or more books in your cart are no longer available"
                    );
                }

                const formatInventory = book.formats?.[item.format];
                if (!formatInventory || formatInventory.total <= 0) {
                    throw new AppError(
                        400,
                        `Format "${item.format}" is no longer offered for "${book.title}"`
                    );
                }

                // Conditional atomic inventory update to prevent overselling
                const updateResult = await Book.updateOne(
                    {
                        _id: item.bookId,
                        [`formats.${item.format}.available`]: {
                            $gte: item.quantity
                        }
                    },
                    {
                        $inc: {
                            [`formats.${item.format}.available`]: -item.quantity
                        }
                    },
                    { session }
                );

                if (updateResult.modifiedCount !== 1) {
                    throw new AppError(
                        409,
                        `Insufficient available copies for "${book.title}" (${item.format})`,
                        {
                            bookId: bookIdStr,
                            format: item.format,
                            availableCopies: formatInventory.available
                        }
                    );
                }

                totalCopies += item.quantity;
                orderItems.push({
                    bookId: book._id,
                    title: book.title,
                    author: book.author,
                    category: book.category,
                    coverImageId: book.coverImageId,
                    format: item.format,
                    quantity: item.quantity,
                    feePerCopy: RENTAL_FEE_PER_BOOK
                });
            }

            // Calculate rental fees and due date on the server
            const orderDate = new Date();
            const dueDate = addDays(orderDate, RENTAL_DURATION_DAYS);
            const totalFee = roundCurrency(totalCopies * RENTAL_FEE_PER_BOOK);

            const [order] = await Order.create(
                [
                    {
                        userId: user._id,
                        userName: user.name,
                        userEmail: user.email,
                        items: orderItems,
                        totalCopies,
                        totalFee,
                        orderDate,
                        dueDate
                    }
                ],
                { session }
            );

            await EmailJob.create(
                [
                    {
                        orderId: order._id,
                        status: "pending",
                        attempts: 0,
                        nextRetryAt: orderDate,
                        lastError: null,
                        sentAt: null
                    }
                ],
                { session }
            );

            await Cart.updateOne(
                { _id: cart._id },
                { $set: { items: [] } },
                { session }
            );

            createdOrder = order;
        });
    } finally {
        await session.endSession();
    }

    // 3. Trigger immediate first delivery attempt after commit; failures are retried by the email worker
    let emailSent = false;
    try {
        emailSent = await processEmailJobForOrder(createdOrder._id);
    } catch (emailError) {
        console.error(
            `Order ${createdOrder._id.toString()} committed, but initial email job trigger failed:`,
            emailError.message
        );
    }

    return {
        order: serializeOrder(createdOrder),
        emailSent
    };
}

export async function getUserOrders(userId, { paginated, page, limit }) {
    if (!paginated) {
        const orders = await Order.find({ userId })
            .sort({ orderDate: -1 })
            .lean();
        return {
            orders: orders.map(serializeOrder),
            total: orders.length
        };
    }

    const skip = (page - 1) * limit;
    const [orders, total] = await Promise.all([
        Order.find({ userId })
            .sort({ orderDate: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Order.countDocuments({ userId })
    ]);

    return {
        orders: orders.map(serializeOrder),
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit)
    };
}

export async function getUserOrderById(userId, orderId) {
    const order = await Order.findOne({ _id: orderId, userId }).lean();
    if (!order) {
        throw new AppError(404, "Order not found");
    }

    return serializeOrder(order);
}
