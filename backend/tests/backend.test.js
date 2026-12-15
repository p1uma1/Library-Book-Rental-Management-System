import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import http from "node:http";
import mongoose from "mongoose";

import app from "../src/app.js";
import User from "../src/models/User.js";
import Book from "../src/models/Book.js";
import Cart from "../src/models/Cart.js";
import Order from "../src/models/Order.js";
import {
    BOOK_CATEGORIES,
    BOOK_FORMATS,
    RENTAL_DURATION_DAYS,
    RENTAL_FEE_PER_BOOK,
    normalizeCategory,
    normalizeFormat
} from "../src/constants/bookConstants.js";
import {
    validateLoginInput,
    validateRegisterInput
} from "../src/validators/auth.validator.js";
import { validateBookListQuery } from "../src/validators/book.validator.js";
import {
    validateAddCartItemInput,
    validateCartItemIdentifier,
    validateMergeCartInput,
    validateUpdateCartItemInput
} from "../src/validators/cart.validator.js";
import { validateOrderListQuery } from "../src/validators/order.validator.js";
import {
    buildBookFilter,
    buildBookSearchPipeline,
    serializeBook
} from "../src/services/bookService.js";
import { buildOrderConfirmationEmail } from "../src/services/emailService.js";

function invokeExpress(expressApp, { method = "GET", url = "/", headers = {}, body = null }) {
    return new Promise((resolve, reject) => {
        const socket = new PassThrough();
        socket.remoteAddress = "127.0.0.1";
        socket.setTimeout = () => {};

        const req = new http.IncomingMessage(socket);
        req.method = method;
        req.url = url;
        req.headers = { host: "localhost", ...headers };

        const payload = body !== null ? JSON.stringify(body) : null;
        if (payload !== null) {
            req.headers["content-type"] = "application/json";
            req.headers["content-length"] = String(Buffer.byteLength(payload));
        }

        const res = new http.ServerResponse(req);
        const chunks = [];

        res.assignSocket(socket);
        const originalWrite = res.write.bind(res);
        const originalEnd = res.end.bind(res);

        res.write = (chunk, encoding, cb) => {
            if (chunk) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
            }
            return originalWrite(chunk, encoding, cb);
        };

        res.end = (chunk, encoding, cb) => {
            if (chunk) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
            }
            const result = originalEnd(chunk, encoding, cb);
            const rawText = Buffer.concat(chunks).toString("utf8");
            let parsedBody = rawText;
            try {
                parsedBody = rawText ? JSON.parse(rawText) : null;
            } catch {
                // Keep raw text if non-JSON
            }
            resolve({
                status: res.statusCode,
                headers: res.getHeaders(),
                body: parsedBody
            });
            return result;
        };

        expressApp(req, res, reject);

        if (payload !== null) {
            req.push(payload);
        }
        req.push(null);
    });
}

describe("Constants & normalization", () => {
    it("normalizes formats and categories case-insensitively", () => {
        assert.equal(normalizeFormat("Paperback"), "paperback");
        assert.equal(normalizeFormat("Hardcover"), "hardcover");
        assert.equal(normalizeFormat("E-Book"), "ebook");
        assert.equal(normalizeFormat("ebook"), "ebook");
        assert.equal(normalizeFormat("audiobook"), null);

        assert.equal(normalizeCategory("academic"), "Academic");
        assert.equal(normalizeCategory("Non-Fiction"), "Non-Fiction");
        assert.equal(normalizeCategory("Unknown"), null);
        assert.equal(RENTAL_FEE_PER_BOOK, 2.5);
        assert.equal(RENTAL_DURATION_DAYS, 14);
        assert.deepEqual(BOOK_FORMATS, ["hardcover", "paperback", "ebook"]);
        assert.deepEqual(BOOK_CATEGORIES, [
            "Fiction",
            "Non-Fiction",
            "Academic",
            "Comics"
        ]);
    });
});

describe("Database schemas and indexes", () => {
    it("configures exactly the required indexes on Users, Carts, Orders, and Books", () => {
        const userEmailOptions = User.schema.path("email").options;
        assert.equal(userEmailOptions.unique, true);

        const cartUserIdOptions = Cart.schema.path("userId").options;
        assert.equal(cartUserIdOptions.unique, true);

        const orderIndexes = Order.schema.indexes();
        assert.ok(
            orderIndexes.some(
                ([keys]) => keys.userId === 1 && keys.orderDate === -1
            ),
            "Orders should have compound index { userId: 1, orderDate: -1 }"
        );

        const bookIndexes = Book.schema.indexes();
        assert.equal(
            bookIndexes.length,
            0,
            "Books should not define unnecessary extra secondary indexes"
        );
    });

    it("strips passwordHash when serializing User to JSON", () => {
        const user = new User({
            name: "Ada Lovelace",
            email: "ADA@Example.com",
            passwordHash: "hashed-secret"
        });

        const json = user.toJSON();
        assert.equal(json.email, "ada@example.com");
        assert.equal("passwordHash" in json, false);
    });

    it("validates Book inventory bounds (0 <= available <= total)", async () => {
        const validBook = new Book({
            title: "Test Book",
            author: "Author",
            description: "Description",
            category: "Academic",
            coverImageId: new mongoose.Types.ObjectId(),
            formats: {
                hardcover: { total: 5, available: 3 },
                paperback: { total: 2, available: 0 },
                ebook: { total: 0, available: 0 }
            }
        });
        await assert.doesNotReject(() => validBook.validate());

        const invalidBook = new Book({
            title: "Broken Book",
            author: "Author",
            description: "Description",
            category: "Academic",
            coverImageId: new mongoose.Types.ObjectId(),
            formats: {
                hardcover: { total: 2, available: 5 }
            }
        });
        await assert.rejects(() => invalidBook.validate());
    });

    it("assigns _id to Cart items and rejects duplicate bookId + format", async () => {
        const bookId = new mongoose.Types.ObjectId();
        const cart = new Cart({
            userId: new mongoose.Types.ObjectId(),
            items: [
                { bookId, format: "paperback", quantity: 1 },
                { bookId, format: "hardcover", quantity: 2 }
            ]
        });
        await assert.doesNotReject(() => cart.validate());
        assert.ok(cart.items[0]._id);

        const duplicateCart = new Cart({
            userId: new mongoose.Types.ObjectId(),
            items: [
                { bookId, format: "paperback", quantity: 1 },
                { bookId, format: "paperback", quantity: 2 }
            ]
        });
        await assert.rejects(() => duplicateCart.validate());
    });
});

describe("Validators", () => {
    it("validates register and login payloads", () => {
        const reg = validateRegisterInput({
            name: "  Alice ",
            email: " Alice@Test.COM ",
            password: "secretpassword"
        });
        assert.deepEqual(reg, {
            name: "Alice",
            email: "alice@test.com",
            password: "secretpassword"
        });

        assert.throws(() =>
            validateRegisterInput({
                name: "Alice",
                email: "not-an-email",
                password: "secretpassword"
            })
        );

        const login = validateLoginInput({
            email: "ALICE@test.com",
            password: "secretpassword"
        });
        assert.equal(login.email, "alice@test.com");
    });

    it("validates book list query parameters", () => {
        const parsed = validateBookListQuery({
            search: " physics ",
            category: "Academic",
            format: "Paperback",
            availability: "available",
            page: "2",
            limit: "10"
        });

        assert.deepEqual(parsed, {
            search: "physics",
            category: "Academic",
            format: "paperback",
            availability: "available",
            page: 2,
            limit: 10
        });

        assert.throws(() => validateBookListQuery({ page: "0" }));
        assert.throws(() => validateBookListQuery({ limit: "500" }));
        assert.throws(() => validateBookListQuery({ format: "vinyl" }));
    });

    it("validates cart item inputs and identifiers", () => {
        const bookId = new mongoose.Types.ObjectId().toString();
        const add = validateAddCartItemInput({
            bookId,
            format: "E-Book",
            quantity: 2
        });
        assert.deepEqual(add, { bookId, format: "ebook", quantity: 2 });

        const composite = validateCartItemIdentifier(`${bookId}:Paperback`);
        assert.deepEqual(composite, {
            type: "composite",
            bookId,
            format: "paperback"
        });

        const updated = validateUpdateCartItemInput(bookId, {
            quantity: 3,
            format: "Hardcover"
        });
        assert.equal(updated.quantity, 3);
        assert.equal(updated.identifier.format, "hardcover");

        const merged = validateMergeCartInput({
            items: [{ bookId, format: "Paperback", quantity: 1 }]
        });
        assert.equal(merged.items.length, 1);

        const orderQuery = validateOrderListQuery({ page: "1", limit: "20" });
        assert.deepEqual(orderQuery, { paginated: true, page: 1, limit: 20 });
    });
});

describe("Book query & Atlas Search pipeline builders", () => {
    it("applies format and availability to the same format entry", () => {
        const filter = buildBookFilter({
            category: "Academic",
            format: "paperback",
            availability: "available"
        });

        assert.deepEqual(filter, {
            category: "Academic",
            "formats.paperback.total": { $gt: 0 },
            "formats.paperback.available": { $gt: 0 }
        });
    });

    it("checks any format when availability=available without format", () => {
        const filter = buildBookFilter({
            category: null,
            format: null,
            availability: "available"
        });

        assert.deepEqual(filter, {
            $or: [
                { "formats.hardcover.available": { $gt: 0 } },
                { "formats.paperback.available": { $gt: 0 } },
                { "formats.ebook.available": { $gt: 0 } }
            ]
        });
    });

    it("builds Atlas Search pipeline with $search, $match, deterministic _id sort, and $facet pagination", () => {
        const filter = buildBookFilter({
            category: "Academic",
            format: "paperback",
            availability: "available"
        });
        const pipeline = buildBookSearchPipeline({
            search: "physics",
            filter,
            skip: 10,
            limit: 10
        });

        assert.ok("$search" in pipeline[0], "First stage must be $search");
        assert.ok("$addFields" in pipeline[1], "Second stage adds searchScore");
        assert.deepEqual(pipeline[2], { $match: filter });
        assert.deepEqual(pipeline[3], {
            $sort: { searchScore: -1, _id: 1 }
        });
        assert.ok("$facet" in pipeline[4], "Final stage paginates with $facet");
        assert.deepEqual(pipeline[4].$facet.books.slice(0, 2), [
            { $skip: 10 },
            { $limit: 10 }
        ]);
    });

    it("serializes book with derived availability and coverUrl", () => {
        const bookId = new mongoose.Types.ObjectId();
        const coverId = new mongoose.Types.ObjectId();
        const serialized = serializeBook({
            _id: bookId,
            title: "Dune",
            author: "Frank Herbert",
            description: "Desert planet",
            category: "Fiction",
            coverImageId: coverId,
            formats: {
                hardcover: { total: 4, available: 2 },
                paperback: { total: 3, available: 0 },
                ebook: { total: 0, available: 0 }
            }
        });

        assert.equal(serialized.totalCopies, 7);
        assert.equal(serialized.availableCopies, 2);
        assert.equal(serialized.isAvailable, true);
        assert.deepEqual(serialized.offeredFormats, ["hardcover", "paperback"]);
        assert.deepEqual(serialized.availableFormats, ["hardcover"]);
        assert.equal(serialized.coverUrl, `/api/books/${bookId.toString()}/cover`);
    });
});

describe("Order confirmation email builder", () => {
    it("formats confirmation email with escaped HTML and exact totals", () => {
        const order = {
            _id: new mongoose.Types.ObjectId(),
            userName: "Jane <Reader>",
            userEmail: "jane@example.com",
            items: [
                {
                    title: "Clean Code",
                    author: "Robert C. Martin",
                    format: "paperback",
                    quantity: 2,
                    feePerCopy: 2.5
                }
            ],
            totalCopies: 2,
            totalFee: 5,
            orderDate: new Date("2026-12-15T10:00:00Z"),
            dueDate: new Date("2026-12-29T10:00:00Z")
        };

        const mail = buildOrderConfirmationEmail(order);
        assert.equal(mail.to, "jane@example.com");
        assert.match(mail.text, /\$5\.00/);
        assert.match(mail.html, /Jane &lt;Reader&gt;/);
        assert.match(mail.html, /Paperback/);
    });
});

describe("Express routing & HTTP error handling", () => {
    it("exposes all 13 API endpoints, validates inputs, and protects cart/order routes", async () => {
        const healthRes = await invokeExpress(app, {
            method: "GET",
            url: "/api/health"
        });
        assert.equal(healthRes.status, 200);
        assert.deepEqual(healthRes.body, { status: "ok" });

        const badRegister = await invokeExpress(app, {
            method: "POST",
            url: "/api/auth/register",
            body: { name: "", email: "bad", password: "123" }
        });
        assert.equal(badRegister.status, 400);

        const badLogin = await invokeExpress(app, {
            method: "POST",
            url: "/api/auth/login",
            body: { email: "bad", password: "" }
        });
        assert.equal(badLogin.status, 400);

        const badBookQuery = await invokeExpress(app, {
            method: "GET",
            url: "/api/books?format=invalid"
        });
        assert.equal(badBookQuery.status, 400);

        const badBookId = await invokeExpress(app, {
            method: "GET",
            url: "/api/books/not-an-id"
        });
        assert.equal(badBookId.status, 400);

        const badCoverId = await invokeExpress(app, {
            method: "GET",
            url: "/api/books/not-an-id/cover"
        });
        assert.equal(badCoverId.status, 400);

        const protectedChecks = [
            ["GET", "/api/cart"],
            ["POST", "/api/cart/items"],
            ["PATCH", "/api/cart/items/123"],
            ["DELETE", "/api/cart/items/123"],
            ["POST", "/api/cart/merge"],
            ["POST", "/api/orders/checkout"],
            ["GET", "/api/orders"],
            ["GET", "/api/orders/123"]
        ];

        for (const [method, url] of protectedChecks) {
            const res = await invokeExpress(app, { method, url });
            assert.equal(
                res.status,
                401,
                `${method} ${url} should require authentication`
            );
        }

        const unknownRoute = await invokeExpress(app, {
            method: "GET",
            url: "/api/does-not-exist"
        });
        assert.equal(unknownRoute.status, 404);
    });
});
