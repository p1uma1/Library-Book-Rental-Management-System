export const BOOK_CATEGORIES = [
    "Fiction",
    "Non-Fiction",
    "Academic",
    "Comics"
];

export const BOOK_FORMATS = [
    "hardcover",
    "paperback",
    "ebook"
];

export const FORMAT_LABELS = {
    hardcover: "Hardcover",
    paperback: "Paperback",
    ebook: "E-Book"
};

export const RENTAL_FEE_PER_BOOK = 2.5;
export const RENTAL_DURATION_DAYS = 14;

const FORMAT_ALIAS_MAP = {
    hardcover: "hardcover",
    paperback: "paperback",
    ebook: "ebook",
    "e-book": "ebook",
    "e book": "ebook"
};

const CATEGORY_MAP = Object.fromEntries(
    BOOK_CATEGORIES.map((category) => [category.toLowerCase(), category])
);

export function normalizeFormat(value) {
    if (typeof value !== "string") {
        return null;
    }

    const key = value.trim().toLowerCase();
    return FORMAT_ALIAS_MAP[key] || null;
}

export function normalizeCategory(value) {
    if (typeof value !== "string") {
        return null;
    }

    const key = value.trim().toLowerCase();
    return CATEGORY_MAP[key] || null;
}
