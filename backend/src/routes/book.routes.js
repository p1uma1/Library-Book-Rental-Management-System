import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { coverUpload } from "../middleware/upload.middleware.js";
import {
    createBookHandler,
    getBook,
    getBookCover,
    getBooks,
    uploadBookCoverHandler
} from "../controllers/bookController.js";

const router = Router();

router.get("/", getBooks);
router.post("/", authenticate, coverUpload.single("cover"), createBookHandler);
router.get("/:id/cover", getBookCover);
router.post(
    "/:id/cover",
    authenticate,
    coverUpload.single("cover"),
    uploadBookCoverHandler
);
router.get("/:id", getBook);

export default router;
