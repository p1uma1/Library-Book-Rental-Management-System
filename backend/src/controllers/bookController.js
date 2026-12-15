import { asyncHandler } from "../utils/asyncHandler.js";
import {
    validateBookListQuery,
    validateObjectIdParam
} from "../validators/book.validator.js";
import {
    getBookById,
    getBookCoverStream,
    listBooks
} from "../services/bookService.js";

export const getBooks = asyncHandler(async (req, res) => {
    const query = validateBookListQuery(req.query);
    const result = await listBooks(query);
    res.status(200).json(result);
});

export const getBook = asyncHandler(async (req, res) => {
    const bookId = validateObjectIdParam(req.params.id, "book ID");
    const book = await getBookById(bookId);
    res.status(200).json(book);
});

export const getBookCover = asyncHandler(async (req, res, next) => {
    const bookId = validateObjectIdParam(req.params.id, "book ID");
    const { file, contentType, stream } = await getBookCoverStream(bookId);

    res.setHeader("Content-Type", contentType);
    if (typeof file.length === "number") {
        res.setHeader("Content-Length", String(file.length));
    }
    res.setHeader("Cache-Control", "public, max-age=86400");

    stream.on("error", (err) => {
        if (!res.headersSent) {
            next(err);
        } else {
            res.destroy(err);
        }
    });

    stream.pipe(res);
});
