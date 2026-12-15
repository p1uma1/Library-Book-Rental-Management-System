import mongoose from "mongoose";
import {
    BOOK_CATEGORIES,
    BOOK_FORMATS,
    normalizeCategory,
    normalizeFormat
} from "../constants/bookConstants.js";
import { AppError } from "../utils/AppError.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const VALID_AVAILABILITY_VALUES = new Set(["all", "available", "unavailable"]);

export function validateObjectIdParam(value, label = "ID") {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        throw new AppError(400, `Invalid ${label}`);
    }
    return value;
}

export function validateBookListQuery(query = {}) {
    const search =
        typeof query.search === "string" ? query.search.trim() : "";

    let category = null;
    if (query.category !== undefined && String(query.category).trim() !== "") {
        category = normalizeCategory(String(query.category));
        if (!category) {
            throw new AppError(
                400,
                `Invalid category. Allowed values: ${BOOK_CATEGORIES.join(", ")}`
            );
        }
    }

    let format = null;
    if (query.format !== undefined && String(query.format).trim() !== "") {
        format = normalizeFormat(String(query.format));
        if (!format) {
            throw new AppError(
                400,
                `Invalid format. Allowed values: ${BOOK_FORMATS.join(", ")}`
            );
        }
    }

    let availability = "all";
    if (
        query.availability !== undefined &&
        String(query.availability).trim() !== ""
    ) {
        const normalizedAvailability = String(query.availability)
            .trim()
            .toLowerCase();
        if (!VALID_AVAILABILITY_VALUES.has(normalizedAvailability)) {
            throw new AppError(
                400,
                "Invalid availability filter. Allowed values: all, available, unavailable"
            );
        }
        availability = normalizedAvailability;
    }

    let page = DEFAULT_PAGE;
    if (query.page !== undefined && String(query.page).trim() !== "") {
        const parsedPage = Number(query.page);
        if (!Number.isSafeInteger(parsedPage) || parsedPage < 1) {
            throw new AppError(400, "Page must be a positive integer");
        }
        page = parsedPage;
    }

    let limit = DEFAULT_LIMIT;
    if (query.limit !== undefined && String(query.limit).trim() !== "") {
        const parsedLimit = Number(query.limit);
        if (
            !Number.isSafeInteger(parsedLimit) ||
            parsedLimit < 1 ||
            parsedLimit > MAX_LIMIT
        ) {
            throw new AppError(
                400,
                `Limit must be an integer between 1 and ${MAX_LIMIT}`
            );
        }
        limit = parsedLimit;
    }

    return {
        search,
        category,
        format,
        availability,
        page,
        limit
    };
}
