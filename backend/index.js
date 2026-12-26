import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";

import authRoutes from "./routes/auth.js";
import contactRoutes from "./routes/contacts.js";
import prospectRoutes from "./routes/prospects.js";
import listingRoutes from "./routes/listings.js";
import publicListingsRoutes from "./routes/publicListings.js";

import reachoutRoutes from "./routes/reachout.js";
import followUpRoutes from "./routes/followUps.js";
import activityRoutes from "./routes/activities.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/", (req, res) => {
  res.json({
    message: "QB Realty API is running.",
    database: mongoose.connection.readyState === 1
      ? "connected"
      : "disconnected"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1
      ? "connected"
      : "disconnected"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/prospects", prospectRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/public/listings", publicListingsRoutes);
app.use("/api/reachout", reachoutRoutes);
app.use("/api/follow-ups", followUpRoutes);
app.use("/api/activities", activityRoutes);

const startServer = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing.");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing.");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully.");

    app.listen(PORT, () => {
      console.log(`QB Realty API running on port ${PORT}.`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();