
import mongoose from "mongoose";

const listingSchema = new mongoose.Schema({
  address: {
    street: { type: String, required: true, trim: true },
    apartment: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "Brooklyn" },
    state: { type: String, trim: true, default: "NY" },
    zipCode: { type: String, trim: true, default: "" }
  },

  borough: {
    type: String,
    enum: ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"],
    default: "Brooklyn",
    index: true
  },

  neighborhood: {
    type: String,
    trim: true,
    default: "",
    index: true
  },

  transactionType: {
    type: String,
    enum: ["Sale", "Rental"],
    default: "Sale",
    index: true
  },

  propertyType: { type: String, trim: true, default: "" },
  price: { type: Number, min: 0, default: 0 },
  bedrooms: { type: Number, min: 0, default: 0 },
  bathrooms: { type: Number, min: 0, default: 0 },
  squareFeet: { type: Number, min: 0, default: null },

  status: {
    type: String,
    enum: [
      "Coming Soon",
      "Active",
      "In Contract",
      "Sold",
      "Withdrawn",
      "Expired"
    ],
    default: "Coming Soon",
    index: true
  },

  listingDate: { type: Date, default: null },
  contractDate: { type: Date, default: null },
  closingDate: { type: Date, default: null },

  description: { type: String, trim: true, default: "" },

  listingUrl: {
    type: String,
    trim: true,
    default: ""
  },

  features: [{ type: String, trim: true }],
  photos: [{ type: String, trim: true }],
  videos: [{ type: String, trim: true }],

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Contact",
    default: null
  },

  prospect: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Prospect",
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
  },

  isArchived: { type: Boolean, default: false, index: true },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });

listingSchema.index({
  "address.street": "text",
  "address.apartment": "text",
  "address.city": "text",
  "address.zipCode": "text",
  borough: "text",
  neighborhood: "text",
  description: "text"
});

export default mongoose.model("Listing", listingSchema);
