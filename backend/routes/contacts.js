
import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";

import {
    createContact,
    getContacts,
    getContactById,
    updateContact,
    archiveContact,
    restoreContact,
    deleteContact,
    assignContact
} from "../controllers/contactController.js";

const router = express.Router();

// All contact routes require authentication.
router.use(authMiddleware);

// =========================================
// CONTACT COLLECTION
// =========================================

// Create a contact
router.post("/", createContact);

// Retrieve and search contacts
router.get("/", getContacts);

// =========================================
// INDIVIDUAL CONTACT
// =========================================

// Retrieve one contact
router.get("/:id", getContactById);

// Update a contact
router.put("/:id", updateContact);

// Archive a contact
router.patch("/:id/archive", archiveContact);

// Restore an archived contact
router.patch("/:id/restore", restoreContact);

// Assign a contact to a QB Realty user
router.patch("/:id/assign", assignContact);

// Permanently delete a contact
router.delete("/:id", deleteContact);

export default router;
