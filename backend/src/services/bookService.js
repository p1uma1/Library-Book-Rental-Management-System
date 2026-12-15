import Book from "../models/Book.js";
import { BOOK_FORMATS } from "../constants/bookConstants.js";
import { BOOKS_SEARCH_INDEX_NAME } from "../config/searchIndex.js";
import { AppError } from "../utils/AppError.js";
import {
    deleteGridFSFileById,
    findGridFSFileById,
    openGridFSDownloadStream,
    uploadBufferToGridFS
} from "./gridfsService.js";

export function serializeBook(bookDoc) {
    const book =
        typeof bookDoc.toObject === "function" ? bookDoc.toObject() : bookDoc;
    const formats = {};
    const offeredFormats = [];
    const availableFormats = [];
    let totalCopies = 0;
    let availableCopies = 0;

    for (const fmt of BOOK_FORMATS) {
        const entry = book.formats?.[fmt] || { total: 0, available: 0 };
        const total = entry.total || 0;
        const available = entry.available || 0;

        formats[fmt] = { total, available };
        totalCopies += total;
        availableCopies += available;

        if (total > 0) {
            offeredFormats.push(fmt);
        }
        if (available > 0) {
            availableFormats.push(fmt);
        }
    }

    return {
        id: book._id.toString(),
        _id: book._id,
        title: book.title,
        author: book.author,
        description: book.description,
        category: book.category,
        coverImageId: book.coverImageId,
        coverUrl: `/api/books/${book._id.toString()}/cover`,
        formats,
        offeredFormats,
        availableFormats,
        totalCopies,
        availableCopies,
        isAvailable: availableCopies > 0,
        createdAt: book.createdAt,
        updatedAt: book.updatedAt
    };
}

export function buildBookFilter({ category, format, availability }) {
    const match = {};

    if (category) {
        match.category = category;
    }

    if (format) {
        match[`formats.${format}.total`] = { $gt: 0 };

        if (availability === "available") {
            match[`formats.${format}.available`] = { $gt: 0 };
        } else if (availability === "unavailable") {
            match[`formats.${format}.available`] = 0;
        }
    } else if (availability === "available") {
        match.$or = BOOK_FORMATS.map((fmt) => ({
            [`formats.${fmt}.available`]: { $gt: 0 }
        }));
    } else if (availability === "unavailable") {
        for (const fmt of BOOK_FORMATS) {
            match[`formats.${fmt}.available`] = 0;
        }
    }

    return match;
}

export function buildBookSearchPipeline({ search, filter, skip, limit }) {
    const pipeline = [
        {
            $search: {
                index: BOOKS_SEARCH_INDEX_NAME,
                compound: {
                    should: [
                        {
                            autocomplete: {
                                query: search,
                                path: "title",
                                fuzzy: {
                                    maxEdits: 1,
                                    prefixLength: 1
                                },
                                score: { boost: { value: 4 } }
                            }
                        },
                        {
                            autocomplete: {
                                query: search,
                                path: "author",
                                fuzzy: {
                                    maxEdits: 1,
                                    prefixLength: 1
                                },
                                score: { boost: { value: 3 } }
                            }
                        },
                        {
                            text: {
                                query: search,
                                path: "title",
                                fuzzy: {
                                    maxEdits: 2,
                                    prefixLength: 1
                                },
                                score: { boost: { value: 3 } }
                            }
                        },
                        {
                            text: {
                                query: search,
                                path: "author",
                                fuzzy: {
                                    maxEdits: 2,
                                    prefixLength: 1
                                },
                                score: { boost: { value: 2 } }
                            }
                        },
                        {
                            text: {
                                query: search,
                                path: "description",
                                fuzzy: {
                                    maxEdits: 1,
                                    prefixLength: 2
                                }
                            }
                        }
                    ],
                    minimumShouldMatch: 1
                }
            }
        },
        {
            $addFields: {
                searchScore: { $meta: "searchScore" }
            }
        }
    ];

    if (Object.keys(filter).length > 0) {
        pipeline.push({ $match: filter });
    }

    pipeline.push(
        {
            $sort: {
                searchScore: -1,
                _id: 1
            }
        },
        {
            $facet: {
                books: [
                    { $skip: skip },
                    { $limit: limit },
                    { $project: { searchScore: 0 } }
                ],
                metadata: [{ $count: "total" }]
            }
        }
    );

    return pipeline;
}

export async function listBooks({
    search,
    category,
    format,
    availability,
    page,
    limit
}) {
    const filter = buildBookFilter({ category, format, availability });
    const skip = (page - 1) * limit;

    let rawBooks;
    let total;

    if (search) {
        const pipeline = buildBookSearchPipeline({
            search,
            filter,
            skip,
            limit
        });
        const [result] = await Book.aggregate(pipeline);
        rawBooks = result?.books || [];
        total = result?.metadata?.[0]?.total || 0;
    } else {
        const [books, count] = await Promise.all([
            Book.find(filter).sort({ _id: 1 }).skip(skip).limit(limit).lean(),
            Book.countDocuments(filter)
        ]);
        rawBooks = books;
        total = count;
    }

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
        books: rawBooks.map(serializeBook),
        total,
        page,
        limit,
        totalPages
    };
}

export async function getBookById(bookId) {
    const book = await Book.findById(bookId).lean();
    if (!book) {
        throw new AppError(404, "Book not found");
    }

    return serializeBook(book);
}

export async function getBookCoverStream(bookId) {
    const book = await Book.findById(bookId)
        .select("coverImageId title")
        .lean();

    if (!book || !book.coverImageId) {
        throw new AppError(404, "Book cover not found");
    }

    const file = await findGridFSFileById(book.coverImageId);
    if (!file) {
        throw new AppError(404, "Cover image file not found");
    }

    const contentType =
        file.metadata?.contentType ||
        file.contentType ||
        "application/octet-stream";

    const stream = openGridFSDownloadStream(book.coverImageId);

    return {
        file,
        contentType,
        stream
    };
}

export async function createBook({
    title,
    author,
    description,
    category,
    formats,
    coverFile
}) {
    const coverImageId = await uploadBufferToGridFS({
        buffer: coverFile.buffer,
        filename: coverFile.originalname || "cover-image",
        contentType: coverFile.mimetype || "application/octet-stream",
        metadata: {
            title,
            author
        }
    });

    try {
        const book = await Book.create({
            title,
            author,
            description,
            category,
            coverImageId,
            formats
        });
        return serializeBook(book);
    } catch (error) {
        try {
            await deleteGridFSFileById(coverImageId);
        } catch {
            // Best-effort cleanup if book creation fails
        }
        throw error;
    }
}

export async function updateBookCover(bookId, coverFile) {
    const book = await Book.findById(bookId);
    if (!book) {
        throw new AppError(404, "Book not found");
    }

    const previousCoverId = book.coverImageId;
    const newCoverId = await uploadBufferToGridFS({
        buffer: coverFile.buffer,
        filename: coverFile.originalname || "cover-image",
        contentType: coverFile.mimetype || "application/octet-stream",
        metadata: {
            title: book.title,
            author: book.author
        }
    });

    try {
        book.coverImageId = newCoverId;
        await book.save();
    } catch (error) {
        try {
            await deleteGridFSFileById(newCoverId);
        } catch {
            // Best-effort cleanup if saving fails
        }
        throw error;
    }

    if (previousCoverId) {
        try {
            await deleteGridFSFileById(previousCoverId);
        } catch {
            // Ignore if old GridFS file is already absent
        }
    }

    return serializeBook(book);
}
