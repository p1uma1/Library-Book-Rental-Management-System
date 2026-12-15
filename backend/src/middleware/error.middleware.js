import multer from "multer";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(req, res, next) {
    next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof AppError) {
        const payload = { message: err.message };
        if (err.details !== undefined) {
            payload.details = err.details;
        }
        return res.status(err.statusCode).json(payload);
    }

    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            message: err.message || "File upload error"
        });
    }

    if (err?.name === "ValidationError") {
        const details = Object.values(err.errors || {}).map((e) => e.message);
        return res.status(400).json({
            message: details[0] || "Validation failed",
            details
        });
    }

    if (err?.name === "CastError") {
        return res.status(400).json({
            message: `Invalid ${err.path || "identifier"} format`
        });
    }

    if (err?.code === 11000) {
        const fields = Object.keys(err.keyPattern || err.keyValue || {});
        const field = fields[0] || "field";
        return res.status(409).json({
            message: `A record with this ${field} already exists`
        });
    }

    if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
        return res.status(401).json({
            message:
                err.name === "TokenExpiredError"
                    ? "Authentication token has expired"
                    : "Invalid authentication token"
        });
    }

    console.error("Unhandled error:", err);

    return res.status(500).json({
        message: "Internal server error"
    });
}
