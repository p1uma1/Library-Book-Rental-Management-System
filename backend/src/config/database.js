import mongoose from "mongoose";

let gridFSBucket = null;

export async function connectDB() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is not defined");
    }

    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const db = await mongoose.connect(process.env.MONGODB_URI);
    gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
        bucketName: "images"
    });
    console.log("MongoDB connected");

    return db;
}

export function getGridFSBucket() {
    if (!mongoose.connection.db) {
        throw new Error("Database connection is not initialized");
    }

    if (!gridFSBucket) {
        gridFSBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
            bucketName: "images"
        });
    }

    return gridFSBucket;
}
