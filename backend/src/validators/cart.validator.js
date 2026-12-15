import mongoose from "mongoose";
import {
    BOOK_FORMATS,
    normalizeFormat
} from "../constants/bookConstants.js";
import { AppError } from "../utils/AppError.js";

function parsePositiveInteger(value, fieldName = "quantity") {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        throw new AppError(400, `${fieldName} must be a positive integer`);
    }
    return parsed;
}

export function validateAddCartItemInput(body = {}) {
    const bookId = body.bookId;
    if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
        throw new AppError(400, "A valid bookId is required");
    }

    const format = normalizeFormat(body.format);
    if (!format) {
        throw new AppError(
            400,
            `Invalid format. Allowed values: ${BOOK_FORMATS.join(", ")}`
        );
    }

    const quantity =
        body.quantity === undefined
            ? 1
            : parsePositiveInteger(body.quantity, "Quantity");

    return {
        bookId: String(bookId),
        format,
        quantity
    };
}

export function validateCartItemIdentifier(paramId, fallbackFormat = undefined) {
    if (!paramId || typeof paramId !== "string") {
        throw new AppError(400, "Cart item identifier is required");
    }

    const trimmed = paramId.trim();

    if (trimmed.includes(":")) {
        const [bookIdPart, formatPart] = trimmed.split(":");
        if (!mongoose.Types.ObjectId.isValid(bookIdPart)) {
            throw new AppError(400, "Invalid bookId in cart item identifier");
        }
        const normalizedFormat = normalizeFormat(formatPart);
        if (!normalizedFormat) {
            throw new AppError(400, "Invalid format in cart item identifier");
        }
        return {
            type: "composite",
            bookId: bookIdPart,
            format: normalizedFormat
        };
    }

    if (!mongoose.Types.ObjectId.isValid(trimmed)) {
        throw new AppError(400, "Invalid cart item identifier");
    }

    const normalizedFallback =
        fallbackFormat !== undefined ? normalizeFormat(fallbackFormat) : null;
    if (fallbackFormat !== undefined && !normalizedFallback) {
        throw new AppError(
            400,
            `Invalid format. Allowed values: ${BOOK_FORMATS.join(", ")}`
        );
    }

    return {
        type: "objectId",
        id: trimmed,
        format: normalizedFallback
    };
}

export function validateUpdateCartItemInput(paramId, body = {}) {
    const identifier = validateCartItemIdentifier(paramId, body.format);
    const quantity = parsePositiveInteger(body.quantity, "Quantity");

    return {
        identifier,
        quantity
    };
}

export function validateMergeCartInput(body = {}) {
    if (!Array.isArray(body.items)) {
        throw new AppError(400, "items must be an array");
    }

    const validatedItems = body.items.map((item, index) => {
        if (!item || typeof item !== "object") {
            throw new AppError(400, `items[${index}] must be an object`);
        }

        const bookId = item.bookId;
        if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
            throw new AppError(400, `items[${index}].bookId is invalid`);
        }

        const format = normalizeFormat(item.format);
        if (!format) {
            throw new AppError(
                400,
                `items[${index}].format is invalid. Allowed values: ${BOOK_FORMATS.join(", ")}`
            );
        }

        const quantity = parsePositiveInteger(
            item.quantity,
            `items[${index}].quantity`
        );

        return {
            bookId: String(bookId),
            format,
            quantity
        };
    });

    return { items: validatedItems };
}
