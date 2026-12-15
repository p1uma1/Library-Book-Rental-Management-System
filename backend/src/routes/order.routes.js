import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import {
    checkout,
    getOrderDetails,
    listOrders
} from "../controllers/orderController.js";

const router = Router();

router.use(authenticate);

router.post("/checkout", checkout);
router.get("/", listOrders);
router.get("/:id", getOrderDetails);

export default router;
