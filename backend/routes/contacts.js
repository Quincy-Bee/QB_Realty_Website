import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";

import {
  createContact,
  getContacts,
  getContactById,
  updateContact,
  addContactInteraction,
  archiveContact,
  restoreContact,
  deleteContact,
  assignContact
} from "../controllers/contactController.js";

import {
  previewContactImport,
  bulkImportContacts
} from "../controllers/contactImportController.js";

const router = express.Router();

router.use(authMiddleware);

// Contact imports
router.post("/import/preview", previewContactImport);
router.post("/import", bulkImportContacts);

// Contact collection
router.post("/", createContact);
router.get("/", getContacts);

// Individual contacts
router.post("/:id/interactions", addContactInteraction);
router.get("/:id", getContactById);
router.put("/:id", updateContact);
router.patch("/:id/archive", archiveContact);
router.patch("/:id/restore", restoreContact);
router.patch("/:id/assign", assignContact);
router.delete("/:id", deleteContact);

export default router;