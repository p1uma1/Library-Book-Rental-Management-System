import { asyncHandler } from "../utils/asyncHandler.js";
import {
    validateBookListQuery,
    validateCoverFile,
    validateCreateBookPayload,
    validateObjectIdParam
} from "../validators/book.validator.js";
import {
    createBook,
    getBookById,
    getBookCoverStream,
    listBooks,
    updateBookCover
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

export const createBookHandler = asyncHandler(async (req, res) => {
    const payload = validateCreateBookPayload(req.body, req.file);
    const book = await createBook(payload);
    res.status(201).json(book);
});

export const uploadBookCoverHandler = asyncHandler(async (req, res) => {
    const bookId = validateObjectIdParam(req.params.id, "book ID");
    const coverFile = validateCoverFile(req.file);
    const book = await updateBookCover(bookId, coverFile);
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
