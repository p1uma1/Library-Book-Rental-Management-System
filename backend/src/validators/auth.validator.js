import { AppError } from "../utils/AppError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;

export function validateRegisterInput(body = {}) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!name) {
        throw new AppError(400, "Name is required");
    }

    if (name.length > 120) {
        throw new AppError(400, "Name must be 120 characters or fewer");
    }

    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AppError(400, "A valid email address is required");
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
        throw new AppError(
            400,
            `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
        );
    }

    if (password.length > MAX_PASSWORD_LENGTH) {
        throw new AppError(
            400,
            `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer`
        );
    }

    return { name, email, password };
}

export function validateLoginInput(body = {}) {
    const email =
        typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !EMAIL_REGEX.test(email)) {
        throw new AppError(400, "A valid email address is required");
    }

    if (!password) {
        throw new AppError(400, "Password is required");
    }

    return { email, password };
}
