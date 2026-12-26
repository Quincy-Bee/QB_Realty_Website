import mongoose from "mongoose";

const reachoutAgentSchema = new mongoose.Schema({
  firstName: { type: String, trim: true, default: "" },
  lastName: { type: String, trim: true, default: "" },
  brokerage: { type: String, trim: true, default: "" },

  email: { type: String, trim: true, lowercase: true, default: "" },
  phone: { type: String, trim: true, default: "" },
  licenseNumber: { type: String, trim: true, default: "" },

  borough: { type: String, trim: true, default: "" },
  neighborhoods: [{ type: String, trim: true }],

  status: {
    type: String,
    enum: [
      "New",
      "Not Contacted",
      "Contacted",
      "Relationship Building",
      "Active Relationship",
      "Do Not Contact"
    ],
    default: "New",
    index: true
  },

  lastContactedAt: { type: Date, default: null },
  lastEmailedAt: { type: Date, default: null },
  nextFollowUpAt: { type: Date, default: null, index: true },

  notes: { type: String, trim: true, default: "" },
  tags: [{ type: String, trim: true }],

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
  },

  isArchived: { type: Boolean, default: false, index: true }
}, { timestamps: true });

reachoutAgentSchema.index({
  firstName: "text",
  lastName: "text",
  brokerage: "text",
  email: "text",
  licenseNumber: "text"
});

export default mongoose.model("ReachoutAgent", reachoutAgentSchema);