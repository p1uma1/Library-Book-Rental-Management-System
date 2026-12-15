import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { connectDB } from "../config/database.js";
import Book from "../models/Book.js";
import {
    deleteGridFSFileById,
    uploadBufferToGridFS
} from "../services/gridfsService.js";
import { ensureBooksSearchIndex } from "./setupSearchIndex.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COVERS_DIR = path.join(__dirname, "covers");

const MIME_BY_EXTENSION = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp"
};

const SEED_BOOKS = [
    {
        title: "Dune",
        author: "Frank Herbert",
        description:
            "Set on the desert planet Arrakis, this sci-fi novel follows Paul Atreides as noble houses clash over the universe's most vital resource.",
        category: "Fiction",
        coverFile: "dune.jpg",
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
        coverFile: "atomic-habits.jpg",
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
        coverFile: "introduction-to-algorithms.jpg",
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
        coverFile: "watchmen.jpg",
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
        coverFile: "sapiens-a-brief-history-of-humankind.jpg",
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
        coverFile: "1984.jpg",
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
        coverFile: "steve-jobs.jpg",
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
        coverFile: "clean-code.jpg",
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
        coverFile: "to-kill-a-mockingbird.jpg",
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
        coverFile: "maus.jpg",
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
        coverFile: "deep-work.jpg",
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
        coverFile: "the-great-gatsby.jpg",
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
        coverFile: "operating-system-concepts.jpg",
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
        coverFile: "batman-year-one.jpg",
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
        coverFile: "educated.jpg",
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
        coverFile: "design-patterns.jpg",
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
        coverFile: "the-hobbit.jpg",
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
        coverFile: "persepolis.jpg",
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
        coverFile: "thinking-fast-and-slow.jpg",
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
        coverFile: "becoming.jpg",
        formats: {
            hardcover: { total: 3, available: 0 },
            paperback: { total: 0, available: 0 },
            ebook: { total: 2, available: 0 }
        }
    }
];

async function readLocalCover(coverFile) {
    const filePath = path.join(COVERS_DIR, coverFile);
    const buffer = await fs.readFile(filePath);
    const ext = path.extname(coverFile).toLowerCase();
    const contentType = MIME_BY_EXTENSION[ext] || "image/jpeg";

    return {
        buffer,
        filename: coverFile,
        contentType
    };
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

        const cover = await readLocalCover(seedBook.coverFile);
        const coverImageId = await uploadBufferToGridFS({
            buffer: cover.buffer,
            filename: cover.filename,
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
