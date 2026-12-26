import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import controller from "../controllers/listingController.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", controller.list);
router.post("/", controller.create);
router.get("/:id", controller.getById);
router.put("/:id", controller.update);
router.patch("/:id/archive", controller.archive);
router.patch("/:id/restore", controller.restore);
router.patch("/:id/assign", controller.assign);
router.delete("/:id", controller.remove);

export default router;