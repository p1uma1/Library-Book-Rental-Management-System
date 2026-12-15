import { asyncHandler } from "../utils/asyncHandler.js";
import {
    validateLoginInput,
    validateRegisterInput
} from "../validators/auth.validator.js";
import { loginUser, registerUser } from "../services/authService.js";

export const register = asyncHandler(async (req, res) => {
    const input = validateRegisterInput(req.body);
    const result = await registerUser(input);
    res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
    const input = validateLoginInput(req.body);
    const result = await loginUser(input);
    res.status(200).json(result);
});
