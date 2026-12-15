import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { connectDB } from "./config/database.js";
import {
    startEmailWorker,
    stopEmailWorker
} from "./services/emailWorker.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await connectDB();
        startEmailWorker();

        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        const shutdown = async (signal) => {
            console.log(`Received ${signal}, shutting down gracefully...`);
            stopEmailWorker();
            server.close(async () => {
                await mongoose.connection.close();
                process.exit(0);
            });
        };

        process.on("SIGINT", () => shutdown("SIGINT"));
        process.on("SIGTERM", () => shutdown("SIGTERM"));
    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

startServer();
