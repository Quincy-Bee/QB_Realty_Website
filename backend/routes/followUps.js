import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getFollowUps,
  createFollowUp,
  updateFollowUp,
  deleteFollowUp
} from "../controllers/followUpController.js";

const router = express.Router();

router.use(authMiddleware);

router.get("/", getFollowUps);
router.post("/", createFollowUp);
router.put("/:id", updateFollowUp);
router.delete("/:id", deleteFollowUp);

export default router;