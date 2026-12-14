import mongoose from "mongoose";
import { BOOK_FORMATS } from "../constants/bookConstants.js";

const cartItemSchema = new mongoose.Schema(
    {
        bookId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Book",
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
        }
    },
    { _id: false }
);

const cartSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        items: {
            type: [cartItemSchema],
            default: [],
            validate: {
                validator: function (items) {
                    const keys = items.map(
                        item => `${item.bookId}:${item.format}`
                    );

                    return new Set(keys).size === keys.length;
                },
                message: "Duplicate cart items are not allowed"
            }
        }
    },
    {
        timestamps: true,
        optimisticConcurrency: true
    }
);

export default mongoose.model("Cart", cartSchema);