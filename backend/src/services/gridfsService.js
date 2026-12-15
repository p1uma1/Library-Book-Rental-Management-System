import { Readable } from "stream";
import mongoose from "mongoose";
import { getGridFSBucket } from "../config/database.js";

export async function uploadBufferToGridFS({
    buffer,
    filename,
    contentType = "application/octet-stream",
    metadata = {}
}) {
    const bucket = getGridFSBucket();

    return new Promise((resolve, reject) => {
        const uploadStream = bucket.openUploadStream(filename, {
            metadata: {
                ...metadata,
                contentType
            }
        });

        Readable.from(buffer)
            .pipe(uploadStream)
            .on("error", reject)
            .on("finish", () => resolve(uploadStream.id));
    });
}

export async function findGridFSFileById(fileId) {
    const bucket = getGridFSBucket();
    const objectId =
        fileId instanceof mongoose.Types.ObjectId
            ? fileId
            : new mongoose.Types.ObjectId(fileId);

    const files = await bucket.find({ _id: objectId }).limit(1).toArray();
    return files[0] || null;
}

export function openGridFSDownloadStream(fileId) {
    const bucket = getGridFSBucket();
    const objectId =
        fileId instanceof mongoose.Types.ObjectId
            ? fileId
            : new mongoose.Types.ObjectId(fileId);

    return bucket.openDownloadStream(objectId);
}

export async function deleteGridFSFileById(fileId) {
    const bucket = getGridFSBucket();
    const objectId =
        fileId instanceof mongoose.Types.ObjectId
            ? fileId
            : new mongoose.Types.ObjectId(fileId);

    await bucket.delete(objectId);
}
