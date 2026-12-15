import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import http from "node:http";
import mongoose from "mongoose";

import app from "../src/app.js";
import User from "../src/models/User.js";
import Book from "../src/models/Book.js";
import Cart from "../src/models/Cart.js";
import EmailJob from "../src/models/EmailJob.js";
import {
    buildBookFilter,
    buildBookSearchPipeline,
    serializeBook
} from "../src/services/bookService.js";
import { validateCreateBookPayload } from "../src/validators/book.validator.js";
import {
    getNextRetryDelayMs,
    isPermanentEmailError
} from "../src/services/emailWorker.js";

function request(method, url) {
    return new Promise((resolve, reject) => {
        const socket = new PassThrough();
        socket.setTimeout = () => {};
        const req = new http.IncomingMessage(socket);
        req.method = method;
        req.url = url;
        req.headers = { host: "localhost" };

        const res = new http.ServerResponse(req);
        res.assignSocket(socket);
        res.on("finish", () => resolve(res.statusCode));

        app(req, res, reject);
        req.push(null);
    });
}

describe("Schema invariants", () => {
    it("never exposes passwordHash in User JSON", () => {
        const user = new User({
            name: "Ada",
            email: "ada@example.com",
            passwordHash: "secret-hash"
        });
        assert.equal("passwordHash" in user.toJSON(), false);
    });

    it("rejects Book inventory where available exceeds total", async () => {
        const book = new Book({
            title: "Dune",
            author: "Frank Herbert",
            description: "Sci-fi",
            category: "Fiction",
            coverImageId: new mongoose.Types.ObjectId(),
            formats: { hardcover: { total: 2, available: 5 } }
        });
        await assert.rejects(() => book.validate());
    });

    it("rejects duplicate bookId + format items in a Cart", async () => {
        const bookId = new mongoose.Types.ObjectId();
        const cart = new Cart({
            userId: new mongoose.Types.ObjectId(),
            items: [
                { bookId, format: "paperback", quantity: 1 },
                { bookId, format: "paperback", quantity: 2 }
            ]
        });
        await assert.rejects(() => cart.validate());
    });
});

describe("Book query & search logic", () => {
    it("applies format and availability to the same format entry", () => {
        assert.deepEqual(
            buildBookFilter({
                category: "Academic",
                format: "paperback",
                availability: "available"
            }),
            {
                category: "Academic",
                "formats.paperback.total": { $gt: 0 },
                "formats.paperback.available": { $gt: 0 }
            }
        );

        assert.deepEqual(
            buildBookFilter({
                category: null,
                format: null,
                availability: "available"
            }),
            {
                $or: [
                    { "formats.hardcover.available": { $gt: 0 } },
                    { "formats.paperback.available": { $gt: 0 } },
                    { "formats.ebook.available": { $gt: 0 } }
                ]
            }
        );
    });

    it("filters after $search, sorts with _id tie-breaker, and paginates via $facet", () => {
        const filter = { category: "Academic" };
        const pipeline = buildBookSearchPipeline({
            search: "physics",
            filter,
            skip: 10,
            limit: 10
        });

        assert.ok("$search" in pipeline[0]);
        assert.deepEqual(pipeline[2], { $match: filter });
        assert.deepEqual(pipeline[3], { $sort: { searchScore: -1, _id: 1 } });
        assert.deepEqual(pipeline[4].$facet.books.slice(0, 2), [
            { $skip: 10 },
            { $limit: 10 }
        ]);
    });

    it("derives book availability and formats from per-format inventory", () => {
        const bookId = new mongoose.Types.ObjectId();
        const result = serializeBook({
            _id: bookId,
            title: "Dune",
            author: "Frank Herbert",
            description: "Sci-fi",
            category: "Fiction",
            coverImageId: new mongoose.Types.ObjectId(),
            formats: {
                hardcover: { total: 4, available: 2 },
                paperback: { total: 3, available: 0 },
                ebook: { total: 0, available: 0 }
            }
        });

        assert.equal(result.totalCopies, 7);
        assert.equal(result.availableCopies, 2);
        assert.deepEqual(result.offeredFormats, ["hardcover", "paperback"]);
        assert.deepEqual(result.availableFormats, ["hardcover"]);
    });

    it("validates multipart book creation payload and requires a Multer cover file", () => {
        const fakeFile = {
            originalname: "cover.jpg",
            mimetype: "image/jpeg",
            buffer: Buffer.from("fake-image-bytes")
        };

        const valid = validateCreateBookPayload(
            {
                title: "Neuromancer",
                author: "William Gibson",
                description: "Cyberpunk classic.",
                category: "fiction",
                formats: JSON.stringify({
                    hardcover: { total: 3, available: 2 },
                    "E-Book": { total: 5, available: 5 }
                })
            },
            fakeFile
        );

        assert.equal(valid.category, "Fiction");
        assert.deepEqual(valid.formats, {
            hardcover: { total: 3, available: 2 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 5, available: 5 }
        });

        assert.throws(
            () =>
                validateCreateBookPayload(
                    {
                        title: "Neuromancer",
                        author: "William Gibson",
                        description: "Cyberpunk classic.",
                        category: "Fiction",
                        format: "paperback",
                        availableCopies: 2
                    },
                    null
                ),
            /Cover image file is required/
        );
    });
});

describe("Auth protection", () => {
    it("blocks unauthenticated access to cart, order, and book upload endpoints", async () => {
        const protectedRoutes = [
            ["POST", "/api/books"],
            ["POST", "/api/books/123/cover"],
            ["GET", "/api/cart"],
            ["POST", "/api/cart/items"],
            ["PATCH", "/api/cart/items/123"],
            ["DELETE", "/api/cart/items/123"],
            ["POST", "/api/cart/merge"],
            ["POST", "/api/orders/checkout"],
            ["GET", "/api/orders"],
            ["GET", "/api/orders/123"]
        ];

        for (const [method, url] of protectedRoutes) {
            assert.equal(await request(method, url), 401, `${method} ${url}`);
        }
    });
});

describe("Email job retry strategy", () => {
    it("uses exponential backoff (1m, 2m, 4m, 8m) and stops after 5 attempts", () => {
        const min = 60 * 1000;
        assert.equal(getNextRetryDelayMs(1), 1 * min);
        assert.equal(getNextRetryDelayMs(2), 2 * min);
        assert.equal(getNextRetryDelayMs(3), 4 * min);
        assert.equal(getNextRetryDelayMs(4), 8 * min);
        assert.equal(getNextRetryDelayMs(5), null);
    });

    it("distinguishes permanent SMTP/recipient errors from transient failures", () => {
        assert.equal(isPermanentEmailError({ responseCode: 550 }), true);
        assert.equal(isPermanentEmailError({ code: "EENVELOPE" }), true);
        assert.equal(isPermanentEmailError({ responseCode: 421 }), false);
        assert.equal(isPermanentEmailError({ code: "ETIMEDOUT" }), false);
    });

    it("uses emailJobs collection with status+nextRetryAt and unique orderId indexes", () => {
        assert.equal(EmailJob.collection.name, "emailJobs");
        const indexes = EmailJob.schema.indexes();
        assert.ok(
            indexes.some(([keys]) => keys.status === 1 && keys.nextRetryAt === 1)
        );
        assert.ok(
            indexes.some(
                ([keys, opts]) => keys.orderId === 1 && opts?.unique === true
            )
        );
    });
});
