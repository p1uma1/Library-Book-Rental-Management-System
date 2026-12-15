import { Router } from "express";
import {
    getBook,
    getBookCover,
    getBooks
} from "../controllers/bookController.js";

const router = Router();

router.get("/", getBooks);
router.get("/:id/cover", getBookCover);
router.get("/:id", getBook);

export default router;
