import mongoose from "mongoose";
import { AppError } from "../utils/AppError.js";

const MAX_LIMIT = 100;

export function validateOrderIdParam(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new AppError(400, "Invalid order ID");
    }
    return id;
}

export function validateOrderListQuery(query = {}) {
    const hasPagination =
        query.page !== undefined || query.limit !== undefined;

    if (!hasPagination) {
        return { paginated: false, page: 1, limit: null };
    }

    let page = 1;
    if (query.page !== undefined && String(query.page).trim() !== "") {
        const parsedPage = Number(query.page);
        if (!Number.isSafeInteger(parsedPage) || parsedPage < 1) {
            throw new AppError(400, "Page must be a positive integer");
        }
        page = parsedPage;
    }

    let limit = 10;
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

    return { paginated: true, page, limit };
}
