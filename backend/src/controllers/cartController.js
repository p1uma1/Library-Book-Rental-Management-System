import { asyncHandler } from "../utils/asyncHandler.js";
import {
    validateAddCartItemInput,
    validateCartItemIdentifier,
    validateMergeCartInput,
    validateUpdateCartItemInput
} from "../validators/cart.validator.js";
import {
    addCartItem,
    getCart,
    mergeGuestCart,
    removeCartItem,
    updateCartItemQuantity
} from "../services/cartService.js";

export const retrieveCart = asyncHandler(async (req, res) => {
    const cart = await getCart(req.user._id);
    res.status(200).json(cart);
});

export const addItemToCart = asyncHandler(async (req, res) => {
    const input = validateAddCartItemInput(req.body);
    const cart = await addCartItem(req.user._id, input);
    res.status(201).json(cart);
});

export const updateItemQuantity = asyncHandler(async (req, res) => {
    const input = validateUpdateCartItemInput(req.params.id, req.body);
    const cart = await updateCartItemQuantity(req.user._id, input);
    res.status(200).json(cart);
});

export const deleteItemFromCart = asyncHandler(async (req, res) => {
    const fallbackFormat = req.query?.format ?? req.body?.format;
    const identifier = validateCartItemIdentifier(
        req.params.id,
        fallbackFormat
    );
    const cart = await removeCartItem(req.user._id, identifier);
    res.status(200).json(cart);
});

export const mergeCart = asyncHandler(async (req, res) => {
    const { items } = validateMergeCartInput(req.body);
    const result = await mergeGuestCart(req.user._id, items);
    res.status(200).json(result);
});
