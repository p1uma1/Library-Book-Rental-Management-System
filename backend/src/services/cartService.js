import Book from "../models/Book.js";
import Cart from "../models/Cart.js";
import { RENTAL_FEE_PER_BOOK } from "../constants/bookConstants.js";
import { AppError } from "../utils/AppError.js";

const MAX_OPTIMISTIC_RETRIES = 3;

function roundCurrency(amount) {
    return Number(amount.toFixed(2));
}

function findMatchingItemIndex(items, identifier) {
    if (identifier.type === "composite") {
        return items.findIndex(
            (item) =>
                item.bookId.toString() === identifier.bookId &&
                item.format === identifier.format
        );
    }

    const bySubdocId = items.findIndex(
        (item) => item._id && item._id.toString() === identifier.id
    );
    if (bySubdocId !== -1) {
        return bySubdocId;
    }

    if (identifier.format) {
        return items.findIndex(
            (item) =>
                item.bookId.toString() === identifier.id &&
                item.format === identifier.format
        );
    }

    return -1;
}

async function withCartRetry(operation) {
    for (let attempt = 1; attempt <= MAX_OPTIMISTIC_RETRIES; attempt += 1) {
        try {
            return await operation();
        } catch (err) {
            const isRetryable =
                err?.name === "VersionError" || err?.code === 11000;
            if (!isRetryable || attempt === MAX_OPTIMISTIC_RETRIES) {
                throw err;
            }
        }
    }
}

export async function formatCartResponse(cart) {
    if (!cart || !cart.items || cart.items.length === 0) {
        return {
            items: [],
            totalItems: 0,
            totalFee: 0,
            feePerCopy: RENTAL_FEE_PER_BOOK
        };
    }

    const uniqueBookIds = [
        ...new Set(cart.items.map((item) => item.bookId.toString()))
    ];

    const books = await Book.find({ _id: { $in: uniqueBookIds } }).lean();
    const bookMap = new Map(books.map((book) => [book._id.toString(), book]));

    const formattedItems = [];
    let totalItems = 0;

    for (const item of cart.items) {
        const bookIdStr = item.bookId.toString();
        const book = bookMap.get(bookIdStr);
        if (!book) {
            continue;
        }

        const formatInventory = book.formats?.[item.format] || {
            total: 0,
            available: 0
        };
        const availableCopies = formatInventory.available || 0;
        const totalCopies = formatInventory.total || 0;
        const lineFee = roundCurrency(item.quantity * RENTAL_FEE_PER_BOOK);

        totalItems += item.quantity;

        formattedItems.push({
            id: item._id ? item._id.toString() : `${bookIdStr}:${item.format}`,
            _id: item._id,
            bookId: bookIdStr,
            title: book.title,
            author: book.author,
            category: book.category,
            coverImageId: book.coverImageId,
            coverUrl: `/api/books/${bookIdStr}/cover`,
            format: item.format,
            quantity: item.quantity,
            availableCopies,
            totalCopies,
            inStock: totalCopies > 0 && availableCopies >= item.quantity,
            feePerCopy: RENTAL_FEE_PER_BOOK,
            lineFee
        });
    }

    return {
        id: cart._id?.toString(),
        items: formattedItems,
        totalItems,
        totalFee: roundCurrency(totalItems * RENTAL_FEE_PER_BOOK),
        feePerCopy: RENTAL_FEE_PER_BOOK,
        updatedAt: cart.updatedAt
    };
}

export async function getCart(userId) {
    const cart = await Cart.findOne({ userId });
    return formatCartResponse(cart);
}

export async function addCartItem(userId, { bookId, format, quantity }) {
    const book = await Book.findById(bookId).lean();
    if (!book) {
        throw new AppError(404, "Book not found");
    }

    const inventory = book.formats?.[format];
    if (!inventory || inventory.total <= 0) {
        throw new AppError(
            400,
            `Format "${format}" is not offered for "${book.title}"`
        );
    }

    if (inventory.available <= 0) {
        throw new AppError(
            409,
            `"${book.title}" (${format}) is currently out of stock`
        );
    }

    const updatedCart = await withCartRetry(async () => {
        let cart = await Cart.findOne({ userId });
        if (!cart) {
            cart = new Cart({ userId, items: [] });
        }

        const existingItem = cart.items.find(
            (item) =>
                item.bookId.toString() === bookId && item.format === format
        );

        const nextQuantity = (existingItem?.quantity || 0) + quantity;
        if (nextQuantity > inventory.available) {
            throw new AppError(
                409,
                `Only ${inventory.available} ${inventory.available === 1 ? "copy" : "copies"} available for "${book.title}" (${format})`,
                { availableCopies: inventory.available }
            );
        }

        if (existingItem) {
            existingItem.quantity = nextQuantity;
        } else {
            cart.items.push({ bookId, format, quantity });
        }

        await cart.save();
        return cart;
    });

    return formatCartResponse(updatedCart);
}

export async function updateCartItemQuantity(userId, { identifier, quantity }) {
    const updatedCart = await withCartRetry(async () => {
        const cart = await Cart.findOne({ userId });
        if (!cart) {
            throw new AppError(404, "Cart item not found");
        }

        const itemIndex = findMatchingItemIndex(cart.items, identifier);
        if (itemIndex === -1) {
            throw new AppError(404, "Cart item not found");
        }

        const targetItem = cart.items[itemIndex];
        const book = await Book.findById(targetItem.bookId).lean();
        if (!book) {
            throw new AppError(404, "Book referenced by cart item no longer exists");
        }

        const inventory = book.formats?.[targetItem.format];
        if (!inventory || inventory.total <= 0) {
            throw new AppError(
                400,
                `Format "${targetItem.format}" is no longer offered for "${book.title}"`
            );
        }

        if (quantity > inventory.available) {
            throw new AppError(
                409,
                `Only ${inventory.available} ${inventory.available === 1 ? "copy" : "copies"} available for "${book.title}" (${targetItem.format})`,
                { availableCopies: inventory.available }
            );
        }

        targetItem.quantity = quantity;
        await cart.save();
        return cart;
    });

    return formatCartResponse(updatedCart);
}

export async function removeCartItem(userId, identifier) {
    const updatedCart = await withCartRetry(async () => {
        const cart = await Cart.findOne({ userId });
        if (!cart) {
            throw new AppError(404, "Cart item not found");
        }

        const itemIndex = findMatchingItemIndex(cart.items, identifier);
        if (itemIndex === -1) {
            throw new AppError(404, "Cart item not found");
        }

        cart.items.splice(itemIndex, 1);
        await cart.save();
        return cart;
    });

    return formatCartResponse(updatedCart);
}

export async function mergeGuestCart(userId, guestItems) {
    // Deduplicate incoming guest items by bookId + format
    const aggregatedGuestMap = new Map();
    for (const item of guestItems) {
        const key = `${item.bookId}:${item.format}`;
        const existing = aggregatedGuestMap.get(key);
        if (existing) {
            existing.quantity += item.quantity;
        } else {
            aggregatedGuestMap.set(key, { ...item });
        }
    }

    const { cart: savedCart, adjustments } = await withCartRetry(async () => {
        let cart = await Cart.findOne({ userId });
        if (!cart) {
            cart = new Cart({ userId, items: [] });
        }

        // Combine existing user cart items with guest items
        const combinedMap = new Map();
        for (const item of cart.items) {
            const bookIdStr = item.bookId.toString();
            const key = `${bookIdStr}:${item.format}`;
            combinedMap.set(key, {
                _id: item._id,
                bookId: bookIdStr,
                format: item.format,
                quantity: item.quantity
            });
        }

        for (const [key, guestItem] of aggregatedGuestMap.entries()) {
            const existing = combinedMap.get(key);
            if (existing) {
                existing.quantity += guestItem.quantity;
            } else {
                combinedMap.set(key, {
                    bookId: guestItem.bookId,
                    format: guestItem.format,
                    quantity: guestItem.quantity
                });
            }
        }

        const allBookIds = [
            ...new Set(
                Array.from(combinedMap.values()).map((entry) => entry.bookId)
            )
        ];
        const books =
            allBookIds.length > 0
                ? await Book.find({ _id: { $in: allBookIds } }).lean()
                : [];
        const bookMap = new Map(
            books.map((book) => [book._id.toString(), book])
        );

        const validatedItems = [];
        const localAdjustments = [];

        for (const entry of combinedMap.values()) {
            const book = bookMap.get(entry.bookId);
            if (!book) {
                localAdjustments.push({
                    bookId: entry.bookId,
                    format: entry.format,
                    requestedQuantity: entry.quantity,
                    appliedQuantity: 0,
                    reason: "book_not_found"
                });
                continue;
            }

            const inventory = book.formats?.[entry.format];
            if (!inventory || inventory.total <= 0) {
                localAdjustments.push({
                    bookId: entry.bookId,
                    title: book.title,
                    format: entry.format,
                    requestedQuantity: entry.quantity,
                    appliedQuantity: 0,
                    reason: "format_not_offered"
                });
                continue;
            }

            if (inventory.available <= 0) {
                localAdjustments.push({
                    bookId: entry.bookId,
                    title: book.title,
                    format: entry.format,
                    requestedQuantity: entry.quantity,
                    appliedQuantity: 0,
                    reason: "out_of_stock"
                });
                continue;
            }

            const appliedQuantity = Math.min(entry.quantity, inventory.available);
            if (appliedQuantity < entry.quantity) {
                localAdjustments.push({
                    bookId: entry.bookId,
                    title: book.title,
                    format: entry.format,
                    requestedQuantity: entry.quantity,
                    appliedQuantity,
                    reason: "capped_to_available_stock"
                });
            }

            const itemDoc = {
                bookId: entry.bookId,
                format: entry.format,
                quantity: appliedQuantity
            };
            if (entry._id) {
                itemDoc._id = entry._id;
            }
            validatedItems.push(itemDoc);
        }

        cart.items = validatedItems;
        await cart.save();

        return { cart, adjustments: localAdjustments };
    });

    const formatted = await formatCartResponse(savedCart);
    return {
        ...formatted,
        adjustments
    };
}
