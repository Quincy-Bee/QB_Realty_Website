import mongoose from "mongoose";

const activitySchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    trim: true
  },

  description: {
    type: String,
    required: true,
    trim: true
  },

  entityType: {
    type: String,
    enum: [
      "Contact",
      "Prospect",
      "Listing",
      "ReachoutAgent",
      "FollowUp"
    ],
    required: true,
    index: true
  },

  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },

  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, { timestamps: true });

activitySchema.index({ createdAt: -1 });

export default mongoose.model("Activity", activitySchema);