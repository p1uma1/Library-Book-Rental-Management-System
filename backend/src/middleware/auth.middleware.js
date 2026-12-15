import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const authenticate = asyncHandler(async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AppError(401, "Authentication required");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        throw new AppError(401, "Authentication required");
    }

    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        if (err?.name === "TokenExpiredError") {
            throw new AppError(401, "Authentication token has expired");
        }
        throw new AppError(401, "Invalid authentication token");
    }

    const userId = payload?.sub;
    if (!userId) {
        throw new AppError(401, "Invalid authentication token");
    }

    const user = await User.findById(userId).lean();
    if (!user) {
        throw new AppError(401, "Authenticated user no longer exists");
    }

    req.user = {
        id: user._id.toString(),
        _id: user._id,
        name: user.name,
        email: user.email
    };

    next();
});
