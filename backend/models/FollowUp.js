import mongoose from "mongoose";

const followUpSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },

  type: {
    type: String,
    enum: ["Call", "Email", "Text", "Meeting", "Showing", "Other"],
    default: "Call"
  },

  entityType: {
    type: String,
    enum: ["Contact", "Prospect", "ReachoutAgent", "Listing"],
    required: true,
    index: true
  },

  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    refPath: "entityType"
  },

  dueAt: { type: Date, required: true, index: true },
  notes: { type: String, trim: true, default: "" },

  status: {
    type: String,
    enum: ["Pending", "Completed", "Cancelled"],
    default: "Pending",
    index: true
  },

  completedAt: { type: Date, default: null },
  completedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  }
}, { timestamps: true });

followUpSchema.index({ status: 1, dueAt: 1 });

export default mongoose.model("FollowUp", followUpSchema);