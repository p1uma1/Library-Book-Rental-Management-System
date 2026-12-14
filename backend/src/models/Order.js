import mongoose from "mongoose";
import {
    BOOK_FORMATS,
    BOOK_CATEGORIES
} from "../constants/bookConstants.js";

const orderItemSchema = new mongoose.Schema(
    {
        bookId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Book",
            required: true
        },

        title: {
            type: String,
            required: true
        },

        author: {
            type: String,
            required: true
        },

        category: {
            type: String,
            enum: BOOK_CATEGORIES,
            required: true
        },

        coverImageId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        format: {
            type: String,
            enum: BOOK_FORMATS,
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        feePerCopy: {
            type: Number,
            required: true,
            min: 0
        }
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        userName: {
            type: String,
            required: true
        },

        userEmail: {
            type: String,
            required: true
        },

        items: {
            type: [orderItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Order must contain at least one item"
            }
        },

        totalCopies: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        totalFee: {
            type: Number,
            required: true,
            min: 0
        },

        orderDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        dueDate: {
            type: Date,
            required: true
        }
    }
);

orderSchema.index({
    userId: 1,
    orderDate: -1
});

export default mongoose.model("Order", orderSchema);