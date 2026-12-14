import mongoose from "mongoose";
import { BOOK_CATEGORIES } from "../constants/bookConstants.js";

const inventorySchema = new mongoose.Schema(
    {
        total: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
            validate: Number.isSafeInteger
        },

        available: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
            validate: {
                validator: function (value) {
                    return Number.isSafeInteger(value)
                        && value <= this.total;
                },
                message: "Invalid available inventory"
            }
        }
    },
    { _id: false }
);

const bookSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        author: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            required: true,
            enum: BOOK_CATEGORIES
        },

        coverImageId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        formats: {
            hardcover: {
                type: inventorySchema,
                default: () => ({})
            },

            paperback: {
                type: inventorySchema,
                default: () => ({})
            },

            ebook: {
                type: inventorySchema,
                default: () => ({})
            }
        }
    },
    {
        timestamps: true
    }
);

bookSchema.index({ category: 1 });

export default mongoose.model("Book", bookSchema);