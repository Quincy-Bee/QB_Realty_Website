
import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";

import {
  createContact,
  getContacts,
  getContactById,
  updateContact,
  archiveContact,
  restoreContact,
  assignContact,
  deleteContact
} from "../controllers/contactController.js";

import {
  previewContactImport,
  bulkImportContacts
} from "../controllers/contactImportController.js";

const router = express.Router();

router.use(authMiddleware);

// Import routes must appear before /:id.
router.post("/import/preview", previewContactImport);
router.post("/bulk-import", bulkImportContacts);

// Existing contact routes.
router.post("/", createContact);
router.get("/", getContacts);
router.get("/:id", getContactById);
router.put("/:id", updateContact);
router.patch("/:id/archive", archiveContact);
router.patch("/:id/restore", restoreContact);
router.patch("/:id/assign", assignContact);
router.delete("/:id", deleteContact);

export default router;
