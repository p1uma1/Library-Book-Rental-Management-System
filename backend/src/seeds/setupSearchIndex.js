import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/database.js";
import {
    BOOKS_SEARCH_INDEX_DEFINITION,
    BOOKS_SEARCH_INDEX_NAME
} from "../config/searchIndex.js";
import Book from "../models/Book.js";

export async function ensureBooksSearchIndex() {
    // Ensure the books collection exists before creating a Search index
    const collections = await mongoose.connection.db
        .listCollections({ name: Book.collection.name })
        .toArray();
    if (collections.length === 0) {
        await mongoose.connection.db.createCollection(Book.collection.name);
    }

    const existingIndexes = await Book.collection.listSearchIndexes().toArray();
    const existing = existingIndexes.find(
        (idx) => idx.name === BOOKS_SEARCH_INDEX_NAME
    );

    if (existing) {
        await Book.collection.updateSearchIndex(
            BOOKS_SEARCH_INDEX_NAME,
            BOOKS_SEARCH_INDEX_DEFINITION.definition
        );
        console.log(
            `Updated Atlas Search index "${BOOKS_SEARCH_INDEX_NAME}" on "${Book.collection.name}"`
        );
        return "updated";
    }

    await Book.collection.createSearchIndex(BOOKS_SEARCH_INDEX_DEFINITION);
    console.log(
        `Created Atlas Search index "${BOOKS_SEARCH_INDEX_NAME}" on "${Book.collection.name}"`
    );
    return "created";
}

const isDirectRun =
    process.argv[1] &&
    import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectRun) {
    (async () => {
        try {
            await connectDB();
            await ensureBooksSearchIndex();
        } catch (error) {
            console.error("Failed to set up Atlas Search index:", error);
            process.exitCode = 1;
        } finally {
            await mongoose.connection.close();
        }
    })();
}
