import { asyncHandler } from "../utils/asyncHandler.js";
import {
    validateOrderIdParam,
    validateOrderListQuery
} from "../validators/order.validator.js";
import {
    checkoutCart,
    getUserOrderById,
    getUserOrders
} from "../services/orderService.js";

export const checkout = asyncHandler(async (req, res) => {
    const result = await checkoutCart(req.user);
    res.status(201).json(result);
});

export const listOrders = asyncHandler(async (req, res) => {
    const query = validateOrderListQuery(req.query);
    const result = await getUserOrders(req.user._id, query);
    res.status(200).json(result);
});

export const getOrderDetails = asyncHandler(async (req, res) => {
    const orderId = validateOrderIdParam(req.params.id);
    const order = await getUserOrderById(req.user._id, orderId);
    res.status(200).json(order);
});
