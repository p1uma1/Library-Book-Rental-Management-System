import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/database.js";
import Book from "../models/Book.js";
import {
    deleteGridFSFileById,
    uploadBufferToGridFS
} from "../services/gridfsService.js";
import { ensureBooksSearchIndex } from "./setupSearchIndex.js";

const SEED_BOOKS = [
    {
        title: "Dune",
        author: "Frank Herbert",
        description:
            "Set on the desert planet Arrakis, this sci-fi novel follows Paul Atreides as noble houses clash over the universe's most vital resource.",
        category: "Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg",
        formats: {
            hardcover: { total: 4, available: 2 },
            paperback: { total: 6, available: 4 },
            ebook: { total: 5, available: 5 }
        }
    },
    {
        title: "Atomic Habits",
        author: "James Clear",
        description:
            "A practical self-help guide to building good habits, breaking bad ones, and mastering small daily behaviors.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg",
        formats: {
            hardcover: { total: 4, available: 3 },
            paperback: { total: 6, available: 3 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Introduction to Algorithms",
        author: "Thomas H. Cormen",
        description:
            "A comprehensive computer science textbook covering data structures and algorithms in depth for students and engineers.",
        category: "Academic",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780262046305-L.jpg",
        formats: {
            hardcover: { total: 3, available: 1 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 4, available: 2 }
        }
    },
    {
        title: "Watchmen",
        author: "Alan Moore",
        description:
            "An acclaimed graphic novel examining a group of retired masked vigilantes investigating a conspiracy in an alternate 1985.",
        category: "Comics",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781779501127-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 5, available: 3 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Sapiens: A Brief History of Humankind",
        author: "Yuval Noah Harari",
        description:
            "An exploration of how Homo sapiens shaped societies, economies, and cultures from the Stone Age to the modern era.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 9, available: 9 }
        }
    },
    {
        title: "1984",
        author: "George Orwell",
        description:
            "A dystopian novel depicting a totalitarian regime driven by constant surveillance, historical revisionism, and control of thought.",
        category: "Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 4, available: 0 },
            ebook: { total: 3, available: 0 }
        }
    },
    {
        title: "Steve Jobs",
        author: "Walter Isaacson",
        description:
            "An authorized biography of Apple co-founder Steve Jobs, detailing his creative drive, leadership style, and technological impact.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781451648539-L.jpg",
        formats: {
            hardcover: { total: 3, available: 2 },
            paperback: { total: 4, available: 2 },
            ebook: { total: 2, available: 1 }
        }
    },
    {
        title: "Clean Code",
        author: "Robert C. Martin",
        description:
            "A software engineering handbook presenting principles, patterns, and practices for writing readable and maintainable code.",
        category: "Academic",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 5, available: 3 },
            ebook: { total: 4, available: 2 }
        }
    },
    {
        title: "To Kill a Mockingbird",
        author: "Harper Lee",
        description:
            "A classic novel narrated by Scout Finch exploring justice, empathy, and moral courage in the American South.",
        category: "Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780061120084-L.jpg",
        formats: {
            hardcover: { total: 4, available: 3 },
            paperback: { total: 5, available: 4 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Maus",
        author: "Art Spiegelman",
        description:
            "A Pulitzer Prize-winning graphic memoir recounting the author's father's survival during the Holocaust.",
        category: "Comics",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780394747231-L.jpg",
        formats: {
            hardcover: { total: 3, available: 2 },
            paperback: { total: 4, available: 2 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Deep Work",
        author: "Cal Newport",
        description:
            "A self-help book offering strategies to cultivate focused, distraction-free work in a connected world.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 3, available: 0 },
            ebook: { total: 3, available: 3 }
        }
    },
    {
        title: "The Great Gatsby",
        author: "F. Scott Fitzgerald",
        description:
            "A Jazz Age novel capturing ambition, illusion, and the pursuit of the American Dream on Long Island.",
        category: "Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 8, available: 8 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Operating System Concepts",
        author: "Abraham Silberschatz",
        description:
            "A foundational academic textbook covering process management, memory architecture, file systems, and concurrency.",
        category: "Academic",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781118063330-L.jpg",
        formats: {
            hardcover: { total: 4, available: 2 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Batman: Year One",
        author: "Frank Miller",
        description:
            "A grounded comic story chronicling Bruce Wayne's first year as Batman alongside Detective James Gordon in Gotham.",
        category: "Comics",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781401207526-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 4, available: 2 },
            ebook: { total: 3, available: 2 }
        }
    },
    {
        title: "Educated",
        author: "Tara Westover",
        description:
            "A memoir about growing up off the grid in rural Idaho and pursuing formal education all the way to Cambridge.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780399590504-L.jpg",
        formats: {
            hardcover: { total: 2, available: 0 },
            paperback: { total: 3, available: 0 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Design Patterns",
        author: "Erich Gamma",
        description:
            "The classic academic reference cataloging reusable object-oriented software design patterns and architectural solutions.",
        category: "Academic",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780201633610-L.jpg",
        formats: {
            hardcover: { total: 3, available: 1 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 3, available: 2 }
        }
    },
    {
        title: "The Hobbit",
        author: "J.R.R. Tolkien",
        description:
            "A fantasy novel following Bilbo Baggins on an unexpected journey across Middle-earth to reclaim a dwarven kingdom.",
        category: "Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg",
        formats: {
            hardcover: { total: 3, available: 2 },
            paperback: { total: 4, available: 2 },
            ebook: { total: 3, available: 2 }
        }
    },
    {
        title: "Persepolis",
        author: "Marjane Satrapi",
        description:
            "An autobiographical comic chronicling the author's childhood in Tehran during and after the Islamic Revolution.",
        category: "Comics",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780375714573-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 5, available: 5 },
            ebook: { total: 0, available: 0 }
        }
    },
    {
        title: "Thinking, Fast and Slow",
        author: "Daniel Kahneman",
        description:
            "A behavioral economics classic explaining the two systems that drive how humans make judgments and decisions.",
        category: "Academic",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9780374533557-L.jpg",
        formats: {
            hardcover: { total: 0, available: 0 },
            paperback: { total: 4, available: 2 },
            ebook: { total: 4, available: 2 }
        }
    },
    {
        title: "Becoming",
        author: "Michelle Obama",
        description:
            "An intimate biography and memoir tracing Michelle Obama's journey from Chicago's South Side to the White House.",
        category: "Non-Fiction",
        coverUrl: "https://covers.openlibrary.org/b/isbn/9781524763138-L.jpg",
        formats: {
            hardcover: { total: 3, available: 0 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 2, available: 0 }
        }
    }
];

const CATEGORY_COLORS = {
    Fiction: ["#1e3a8a", "#3b82f6"],
    "Non-Fiction": ["#065f46", "#10b981"],
    Academic: ["#581c87", "#8b5cf6"],
    Comics: ["#991b1b", "#ef4444"]
};

function escapeXml(text) {
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function wrapText(text, maxCharsPerLine = 18) {
    const words = text.split(/\s+/);
    const lines = [];
    let current = "";

    for (const word of words) {
        if ((current + " " + word).trim().length <= maxCharsPerLine) {
            current = (current + " " + word).trim();
        } else {
            if (current) lines.push(current);
            current = word;
        }
    }
    if (current) lines.push(current);

    return lines.slice(0, 4);
}

function generateFallbackCoverSvg(book) {
    const [primary, accent] = CATEGORY_COLORS[book.category] || [
        "#1f2937",
        "#6b7280"
    ];
    const titleLines = wrapText(book.title, 18);
    const titleSvg = titleLines
        .map(
            (line, i) =>
                `<text x="150" y="${155 + i * 32}" font-family="Georgia, serif" font-size="24" font-weight="bold" fill="#ffffff" text-anchor="middle">${escapeXml(line)}</text>`
        )
        .join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450" viewBox="0 0 300 450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${primary}" />
      <stop offset="100%" stop-color="${accent}" />
    </linearGradient>
  </defs>
  <rect width="300" height="450" rx="8" fill="url(#bg)" />
  <rect x="18" y="18" width="264" height="414" rx="4" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="2" />
  <text x="150" y="65" font-family="Arial, sans-serif" font-size="13" letter-spacing="2" fill="rgba(255,255,255,0.85)" text-anchor="middle">${escapeXml(book.category.toUpperCase())}</text>
  ${titleSvg}
  <line x1="80" y1="320" x2="220" y2="320" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />
  <text x="150" y="360" font-family="Arial, sans-serif" font-size="16" fill="rgba(255,255,255,0.92)" text-anchor="middle">${escapeXml(book.author)}</text>
</svg>`;

    return Buffer.from(svg, "utf8");
}

async function fetchCoverOrFallback(book) {
    if (book.coverUrl && process.env.SEED_OFFLINE !== "true") {
        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            const response = await fetch(book.coverUrl, {
                signal: controller.signal
            });
            clearTimeout(timeout);

            if (response.ok) {
                const contentType =
                    response.headers.get("content-type") || "image/jpeg";
                const arrayBuffer = await response.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);

                // Guard against tiny 1x1 placeholder images returned by OpenLibrary
                if (buffer.length > 1000 && contentType.startsWith("image/")) {
                    return {
                        buffer,
                        contentType,
                        extension: contentType.includes("png") ? "png" : "jpg"
                    };
                }
            }
        } catch {
            // Fall through to deterministic SVG cover
        }
    }

    return {
        buffer: generateFallbackCoverSvg(book),
        contentType: "image/svg+xml",
        extension: "svg"
    };
}

function slugify(value) {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

async function seedBooks() {
    const reset = process.argv.includes("--reset");

    await connectDB();

    if (reset) {
        const existingBooks = await Book.find({}, { coverImageId: 1 }).lean();
        for (const existing of existingBooks) {
            if (existing.coverImageId) {
                try {
                    await deleteGridFSFileById(existing.coverImageId);
                } catch {
                    // Ignore missing GridFS files during reset
                }
            }
        }
        await Book.deleteMany({});
        console.log("Cleared existing books and cover images.");
    }

    let insertedCount = 0;
    let skippedCount = 0;

    for (const seedBook of SEED_BOOKS) {
        const exists = await Book.findOne({
            title: seedBook.title,
            author: seedBook.author
        }).lean();

        if (exists) {
            skippedCount += 1;
            continue;
        }

        const cover = await fetchCoverOrFallback(seedBook);
        const filename = `${slugify(seedBook.title)}.${cover.extension}`;
        const coverImageId = await uploadBufferToGridFS({
            buffer: cover.buffer,
            filename,
            contentType: cover.contentType,
            metadata: {
                title: seedBook.title,
                author: seedBook.author
            }
        });

        await Book.create({
            title: seedBook.title,
            author: seedBook.author,
            description: seedBook.description,
            category: seedBook.category,
            coverImageId,
            formats: seedBook.formats
        });

        insertedCount += 1;
    }

    console.log(
        `Book seed complete: ${insertedCount} inserted, ${skippedCount} already existed.`
    );

    try {
        await ensureBooksSearchIndex();
    } catch (error) {
        console.warn(
            "Warning: Could not automatically create Atlas Search index (verify MongoDB Atlas Local is running):",
            error.message
        );
    }
}

seedBooks()
    .catch((error) => {
        console.error("Book seeding failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
