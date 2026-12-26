
import mongoose from "mongoose";

const reachoutAgentSchema = new mongoose.Schema({
  firstName: { type: String, trim: true, default: "" },
  lastName: { type: String, trim: true, default: "" },
  licenseHolderName: { type: String, trim: true, default: "", index: true },

  brokerage: { type: String, trim: true, default: "" },

  businessAddress1: { type: String, trim: true, default: "" },
  businessAddress2: { type: String, trim: true, default: "" },
  city: { type: String, trim: true, default: "", index: true },
  state: { type: String, trim: true, default: "", index: true },
  zip: { type: String, trim: true, default: "" },
  county: { type: String, trim: true, default: "", index: true },

  email: { type: String, trim: true, lowercase: true, default: "" },
  phone: { type: String, trim: true, default: "" },

  licenseNumber: { type: String, trim: true, default: "" },
  licenseType: { type: String, trim: true, default: "" },

  borough: { type: String, trim: true, default: "", index: true },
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

reachoutAgentSchema.index(
  { licenseNumber: 1 },
  {
    unique: true,
    partialFilterExpression: {
      licenseNumber: { $type: "string", $gt: "" }
    }
  }
);

reachoutAgentSchema.index({ brokerage: 1, city: 1 });
reachoutAgentSchema.index({ county: 1, licenseType: 1 });

export default mongoose.model("ReachoutAgent", reachoutAgentSchema);
