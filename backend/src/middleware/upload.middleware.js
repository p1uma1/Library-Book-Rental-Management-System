import multer from "multer";
import { AppError } from "../utils/AppError.js";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/svg+xml"
]);

const MAX_COVER_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const coverUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_COVER_SIZE_BYTES
    },
    fileFilter(req, file, cb) {
        if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
            return cb(
                new AppError(
                    400,
                    "Unsupported image type. Allowed types: JPEG, PNG, WebP, GIF, SVG."
                )
            );
        }
        return cb(null, true);
    }
});
