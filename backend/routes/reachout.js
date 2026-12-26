
import express from "express";
import multer from "multer";
import authMiddleware from "../middleware/authMiddleware.js";
import controller from "../controllers/reachoutController.js";

import {
  previewReachoutImport,
  bulkImportReachoutAgents
} from "../controllers/reachoutImportController.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024
  }
});

router.use(authMiddleware);

// CSV import routes must come before /:id
router.post(
  "/import/preview",
  upload.single("file"),
  previewReachoutImport
);

router.post(
  "/import",
  upload.single("file"),
  bulkImportReachoutAgents
);

// Reachout directory
router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.getById);
router.put("/:id", controller.update);
router.patch("/:id/archive", controller.archive);
router.patch("/:id/restore", controller.restore);
router.patch("/:id/assign", controller.assign);

export default router;
