import mongoose from "mongoose";
import {
    BOOK_CATEGORIES,
    BOOK_FORMATS,
    normalizeCategory,
    normalizeFormat
} from "../constants/bookConstants.js";
import { AppError } from "../utils/AppError.js";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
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

function parseNonNegativeInt(value, fieldName) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
        throw new AppError(400, `${fieldName} must be a non-negative integer`);
    }
    return parsed;
}

export function validateCoverFile(file) {
    if (!file || !file.buffer || file.buffer.length === 0) {
        throw new AppError(
            400,
            "Cover image file is required (multipart field: 'cover')"
        );
    }
    return file;
}

export function validateCreateBookPayload(body = {}, file) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
        throw new AppError(400, "Title is required");
    }

    const author = typeof body.author === "string" ? body.author.trim() : "";
    if (!author) {
        throw new AppError(400, "Author is required");
    }

    const description =
        typeof body.description === "string" ? body.description.trim() : "";
    if (!description) {
        throw new AppError(400, "Description is required");
    }

    const category = normalizeCategory(String(body.category || ""));
    if (!category) {
        throw new AppError(
            400,
            `Invalid category. Allowed values: ${BOOK_CATEGORIES.join(", ")}`
        );
    }

    const formats = {
        hardcover: { total: 0, available: 0 },
        paperback: { total: 0, available: 0 },
        ebook: { total: 0, available: 0 }
    };

    if (body.formats !== undefined && String(body.formats).trim() !== "") {
        let parsedFormats = body.formats;
        if (typeof parsedFormats === "string") {
            try {
                parsedFormats = JSON.parse(parsedFormats);
            } catch {
                throw new AppError(400, "Formats must be valid JSON");
            }
        }

        if (
            !parsedFormats ||
            typeof parsedFormats !== "object" ||
            Array.isArray(parsedFormats)
        ) {
            throw new AppError(400, "Formats must be an object");
        }

        for (const [rawKey, entry] of Object.entries(parsedFormats)) {
            const fmt = normalizeFormat(rawKey);
            if (!fmt) {
                throw new AppError(
                    400,
                    `Invalid format "${rawKey}". Allowed values: ${BOOK_FORMATS.join(", ")}`
                );
            }
            if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
                throw new AppError(
                    400,
                    `Inventory for "${fmt}" must be an object with total and available counts`
                );
            }

            const hasTotal =
                entry.total !== undefined && String(entry.total).trim() !== "";
            const hasAvailable =
                entry.available !== undefined &&
                String(entry.available).trim() !== "";

            const available = hasAvailable
                ? parseNonNegativeInt(entry.available, `${fmt}.available`)
                : hasTotal
                  ? parseNonNegativeInt(entry.total, `${fmt}.total`)
                  : 0;
            const total = hasTotal
                ? parseNonNegativeInt(entry.total, `${fmt}.total`)
                : available;

            if (available > total) {
                throw new AppError(
                    400,
                    `Available copies cannot exceed total copies for "${fmt}"`
                );
            }

            formats[fmt] = { total, available };
        }
    } else if (body.format !== undefined && String(body.format).trim() !== "") {
        const fmt = normalizeFormat(String(body.format));
        if (!fmt) {
            throw new AppError(
                400,
                `Invalid format. Allowed values: ${BOOK_FORMATS.join(", ")}`
            );
        }

        const hasAvailable =
            body.availableCopies !== undefined &&
            String(body.availableCopies).trim() !== "";
        const hasTotal =
            body.totalCopies !== undefined &&
            String(body.totalCopies).trim() !== "";

        const available = hasAvailable
            ? parseNonNegativeInt(body.availableCopies, "availableCopies")
            : hasTotal
              ? parseNonNegativeInt(body.totalCopies, "totalCopies")
              : 1;
        const total = hasTotal
            ? parseNonNegativeInt(body.totalCopies, "totalCopies")
            : available;

        if (available > total) {
            throw new AppError(
                400,
                "availableCopies cannot exceed totalCopies"
            );
        }

        formats[fmt] = { total, available };
    } else {
        throw new AppError(
            400,
            "Provide either 'formats' (JSON) or 'format' with 'availableCopies'"
        );
    }

    const totalOffered = BOOK_FORMATS.reduce(
        (sum, fmt) => sum + formats[fmt].total,
        0
    );
    if (totalOffered <= 0) {
        throw new AppError(
            400,
            "At least one format must have total copies greater than 0"
        );
    }

    const coverFile = validateCoverFile(file);

    return {
        title,
        author,
        description,
        category,
        formats,
        coverFile
    };
}
