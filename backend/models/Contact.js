import mongoose from "mongoose";

const interactionSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000
    },
    type: {
      type: String,
      enum: [
        "call",
        "email",
        "text",
        "meeting",
        "showing",
        "follow_up",
        "other"
      ],
      default: "other"
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

const contactSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ["person", "organization"],
      default: "person",
      required: true
    },

    firstName: { type: String, trim: true, default: "" },
    lastName: { type: String, trim: true, default: "" },
    organizationName: { type: String, trim: true, default: "" },

    displayName: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: ""
    },

    phone: { type: String, trim: true, default: "" },
    alternatePhone: { type: String, trim: true, default: "" },

    instagram: { type: String, trim: true, default: "" },
    website: { type: String, trim: true, default: "" },

    birthday: { type: Date, default: null },

    roles: [
      {
        type: String,
        enum: [
          "buyer",
          "seller",
          "tenant",
          "landlord",
          "agent",
          "broker",
          "property_manager",
          "other"
        ]
      }
    ],

    relationshipStatus: {
      type: String,
      enum: [
        "lead",
        "active_client",
        "past_client",
        "professional_contact",
        "vendor",
        "inactive",
        "other"
      ],
      default: "lead"
    },

    source: {
      type: String,
      trim: true,
      default: "manual"
    },

    sourceDetails: {
      type: String,
      trim: true,
      default: ""
    },

    notes: {
      type: String,
      trim: true,
      default: ""
    },

    // Append-only CRM interaction history.
    interactionHistory: {
      type: [interactionSchema],
      default: []
    },

    address: {
      street: { type: String, default: "", trim: true },
      apartment: { type: String, default: "", trim: true },
      city: { type: String, default: "", trim: true },
      state: { type: String, default: "", trim: true },
      zipCode: { type: String, default: "", trim: true },
      country: {
        type: String,
        default: "United States",
        trim: true
      }
    },

    relationships: [
      {
        contact: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Contact",
          required: true
        },

        relationshipType: {
          type: String,
          enum: [
            "employee",
            "employer",
            "property_manager",
            "managed_by",
            "business_partner",
            "family_member",
            "other"
          ],
          default: "other"
        },

        notes: { type: String, trim: true, default: "" }
      }
    ],

    communicationPreferences: {
      emailMarketing: {
        status: {
          type: String,
          enum: ["unknown", "opted_in", "opted_out"],
          default: "unknown"
        },
        consentDate: { type: Date, default: null },
        consentSource: { type: String, default: "", trim: true }
      },

      smsMarketing: {
        status: {
          type: String,
          enum: ["unknown", "opted_in", "opted_out"],
          default: "unknown"
        },
        consentDate: { type: Date, default: null },
        consentSource: { type: String, default: "", trim: true }
      }
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    audiences: {
      type: [
        {
          type: String,
          enum: [
            "Rental Leads",
            "Instagram",
            "Agent Database",
            "Landlords",
            "Expired"
          ]
        }
      ],
      default: [],
      index: true
    },

    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
);

contactSchema.index({ displayName: 1 });
contactSchema.index({ email: 1 });
contactSchema.index({ phone: 1 });
contactSchema.index({ assignedTo: 1 });
contactSchema.index({ relationshipStatus: 1 });
contactSchema.index({ isArchived: 1 });
contactSchema.index({ source: 1 });
contactSchema.index({ instagram: 1 });
contactSchema.index({ birthday: 1 });

const Contact = mongoose.model("Contact", contactSchema);

export default Contact;