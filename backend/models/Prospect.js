import mongoose from "mongoose";

const prospectSchema = new mongoose.Schema({
  ownerName: { type: String, required: true, trim: true },
  email: { type: String, trim: true, lowercase: true, default: "" },
  phone: { type: String, trim: true, default: "" },

  property: {
    street: { type: String, required: true, trim: true },
    apartment: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "Brooklyn" },
    state: { type: String, trim: true, default: "NY" },
    zipCode: { type: String, trim: true, default: "" },
    propertyType: { type: String, trim: true, default: "" }
  },

  status: {
    type: String,
    enum: [
      "New Lead",
      "Not Contacted",
      "Contacted",
      "Interested",
      "Follow-up Required",
      "Not Interested",
      "Listed",
      "Do Not Contact"
    ],
    default: "New Lead",
    index: true
  },

  lastCalledAt: { type: Date, default: null },
  lastEmailedAt: { type: Date, default: null },
  nextFollowUpAt: { type: Date, default: null, index: true },

  source: { type: String, trim: true, default: "" },
  notes: { type: String, trim: true, default: "" },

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

  isArchived: { type: Boolean, default: false, index: true },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });

prospectSchema.index({
  ownerName: "text",
  email: "text",
  phone: "text",
  "property.street": "text"
});

export default mongoose.model("Prospect", prospectSchema);