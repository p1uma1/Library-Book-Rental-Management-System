import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import {
    addItemToCart,
    deleteItemFromCart,
    mergeCart,
    retrieveCart,
    updateItemQuantity
} from "../controllers/cartController.js";

const router = Router();

router.use(authenticate);

router.get("/", retrieveCart);
router.post("/items", addItemToCart);
router.patch("/items/:id", updateItemQuantity);
router.delete("/items/:id", deleteItemFromCart);
router.post("/merge", mergeCart);

export default router;
