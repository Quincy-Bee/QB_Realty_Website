
import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
  {
    // =========================================
    // CONTACT IDENTITY
    // =========================================

    entityType: {
      type: String,
      enum: ["person", "organization"],
      default: "person",
      required: true
    },

    firstName: {
      type: String,
      trim: true,
      default: ""
    },

    lastName: {
      type: String,
      trim: true,
      default: ""
    },

    organizationName: {
      type: String,
      trim: true,
      default: ""
    },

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

    phone: {
      type: String,
      trim: true,
      default: ""
    },

    alternatePhone: {
      type: String,
      trim: true,
      default: ""
    },

    // =========================================
    // CONTACT ROLES
    // =========================================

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
          "vendor",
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

    // =========================================
    // LEAD SOURCE
    // =========================================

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

    // =========================================
    // ADDRESS
    // =========================================

    address: {
      street: {
        type: String,
        default: "",
        trim: true
      },

      apartment: {
        type: String,
        default: "",
        trim: true
      },

      city: {
        type: String,
        default: "",
        trim: true
      },

      state: {
        type: String,
        default: "",
        trim: true
      },

      zipCode: {
        type: String,
        default: "",
        trim: true
      },

      country: {
        type: String,
        default: "United States",
        trim: true
      }
    },

    // =========================================
    // CONTACT RELATIONSHIPS
    // =========================================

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

        notes: {
          type: String,
          trim: true,
          default: ""
        }
      }
    ],

    // =========================================
    // MARKETING PERMISSIONS
    // =========================================

    communicationPreferences: {
      emailMarketing: {
        status: {
          type: String,
          enum: ["unknown", "opted_in", "opted_out"],
          default: "unknown"
        },

        consentDate: {
          type: Date,
          default: null
        },

        consentSource: {
          type: String,
          default: "",
          trim: true
        }
      },

      smsMarketing: {
        status: {
          type: String,
          enum: ["unknown", "opted_in", "opted_out"],
          default: "unknown"
        },

        consentDate: {
          type: Date,
          default: null
        },

        consentSource: {
          type: String,
          default: "",
          trim: true
        }
      }
    },

    // =========================================
    // CRM OWNERSHIP
    // =========================================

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

    // =========================================
    // CRM AUDIENCES
    // =========================================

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

    // =========================================
    // ARCHIVING
    // =========================================

    isArchived: {
      type: Boolean,
      default: false
    },

    archivedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// =========================================
// INDEXES
// =========================================

contactSchema.index({ displayName: 1 });
contactSchema.index({ email: 1 });
contactSchema.index({ phone: 1 });
contactSchema.index({ assignedTo: 1 });
contactSchema.index({ relationshipStatus: 1 });
contactSchema.index({ isArchived: 1 });
contactSchema.index({ source: 1 });

const Contact = mongoose.model("Contact", contactSchema);

export default Contact;
