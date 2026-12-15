import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError } from "../utils/AppError.js";

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS) || 10;

function getJwtSecret() {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }
    return process.env.JWT_SECRET;
}

export function signAuthToken(user) {
    return jwt.sign(
        {
            sub: user._id.toString(),
            email: user.email
        },
        getJwtSecret(),
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d"
        }
    );
}

export function formatAuthUser(user) {
    return {
        id: user._id.toString(),
        _id: user._id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

export async function registerUser({ name, email, password }) {
    const existing = await User.findOne({ email }).lean();
    if (existing) {
        throw new AppError(409, "An account with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    let user;
    try {
        user = await User.create({
            name,
            email,
            passwordHash
        });
    } catch (error) {
        if (error?.code === 11000) {
            throw new AppError(409, "An account with this email already exists");
        }
        throw error;
    }

    const token = signAuthToken(user);

    return {
        user: formatAuthUser(user),
        token
    };
}

export async function loginUser({ email, password }) {
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
        throw new AppError(401, "Invalid email or password");
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
        throw new AppError(401, "Invalid email or password");
    }

    const token = signAuthToken(user);

    return {
        user: formatAuthUser(user),
        token
    };
}
