
import express from "express";
import {
    loginUser,
    getCurrentUser
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Account login
router.post("/login", loginUser);

// Retrieve authenticated account
router.get("/me", authMiddleware, getCurrentUser);

export default router;
