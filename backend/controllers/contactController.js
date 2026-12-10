
import mongoose from "mongoose";
import Contact from "../models/Contact.js";
import User from "../models/User.js";

// =========================================
// CONSTANTS
// =========================================

const AUDIENCES = [
    "Rental Leads",
    "Instagram",
    "Agent Database",
    "Landlords",
    "Expired"
];

// =========================================
// PERMISSIONS
// =========================================

const isPrivileged = (user) => {
    return ["admin", "broker"].includes(user?.role);
};

const getContactScope = (user) => {
    if (isPrivileged(user)) {
        return {};
    }

    return {
        $or: [
            { assignedTo: user._id },
            { createdBy: user._id }
        ]
    };
};

const combineFilters = (...filters) => {
    const validFilters = filters.filter(
        (filter) => filter && Object.keys(filter).length > 0
    );

    if (validFilters.length === 0) return {};
    if (validFilters.length === 1) return validFilters[0];

    return { $and: validFilters };
};

// =========================================
// HELPERS
// =========================================

const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const buildDisplayName = (contact) => {
    if (contact.entityType === "organization") {
        return (contact.organizationName || "").trim();
    }

    return [
        contact.firstName,
        contact.lastName
    ]
        .filter(Boolean)
        .join(" ")
        .trim();
};

const validateContactId = (id) => {
    return mongoose.isValidObjectId(id);
};

const validateAudiences = (audiences) => {
    if (!Array.isArray(audiences)) {
        return {
            valid: false,
            message: "Audiences must be provided as an array."
        };
    }

    const cleanedAudiences = audiences.map((audience) =>
        typeof audience === "string" ? audience.trim() : ""
    );

    const invalidAudiences = cleanedAudiences.filter(
        (audience) => !AUDIENCES.includes(audience)
    );

    if (invalidAudiences.length > 0) {
        return {
            valid: false,
            message: "One or more selected audiences are invalid."
        };
    }

    return {
        valid: true,
        audiences: [...new Set(cleanedAudiences)]
    };
};

const validateRelationships = async (
    relationships,
    currentUser,
    currentContactId = null
) => {
    if (!Array.isArray(relationships)) {
        return "Relationships must be an array.";
    }

    const contactIds = relationships.map(
        (relationship) => relationship.contact
    );

    for (const id of contactIds) {
        if (!validateContactId(String(id))) {
            return "One or more relationship contact IDs are invalid.";
        }

        if (
            currentContactId &&
            String(id) === String(currentContactId)
        ) {
            return "A contact cannot have a relationship with itself.";
        }
    }

    const uniqueIds = [...new Set(contactIds.map(String))];

    if (uniqueIds.length === 0) return null;

    const visibleContacts = await Contact.countDocuments(
        combineFilters(
            { _id: { $in: uniqueIds } },
            getContactScope(currentUser),
            { isArchived: false }
        )
    );

    if (visibleContacts !== uniqueIds.length) {
        return "One or more related contacts could not be found or accessed.";
    }

    return null;
};

const validateAssignee = async (assignedTo) => {
    if (!validateContactId(String(assignedTo))) {
        return null;
    }

    return User.findOne({
        _id: assignedTo,
        accountStatus: "active"
    });
};

const sanitizeAddress = (address = {}) => ({
    street: address.street || "",
    apartment: address.apartment || "",
    city: address.city || "",
    state: address.state || "",
    zipCode: address.zipCode || "",
    country: address.country || "United States"
});

const sanitizeCommunicationPreferences = (preferences = {}) => ({
    emailMarketing: {
        status: preferences.emailMarketing?.status || "unknown",
        consentDate: preferences.emailMarketing?.consentDate || null,
        consentSource: preferences.emailMarketing?.consentSource || ""
    },
    smsMarketing: {
        status: preferences.smsMarketing?.status || "unknown",
        consentDate: preferences.smsMarketing?.consentDate || null,
        consentSource: preferences.smsMarketing?.consentSource || ""
    }
});

const handleControllerError = (res, error, fallbackMessage) => {
    console.error(fallbackMessage, error);

    if (error.name === "ValidationError") {
        return res.status(400).json({
            message: error.message
        });
    }

    if (error.name === "CastError") {
        return res.status(400).json({
            message: "Invalid contact information."
        });
    }

    return res.status(500).json({
        message: fallbackMessage
    });
};

// =========================================
// CREATE CONTACT
// =========================================

export const createContact = async (req, res) => {
    try {
        const {
            entityType = "person",
            firstName,
            lastName,
            organizationName,
            email,
            phone,
            alternatePhone,
            roles,
            relationshipStatus,
            source,
            sourceDetails,
            address,
            relationships,
            communicationPreferences,
            assignedTo,
            audiences
        } = req.body;

        if (!["person", "organization"].includes(entityType)) {
            return res.status(400).json({
                message: "Invalid contact type."
            });
        }

        let finalAudiences = [];

        if (audiences !== undefined) {
            const audienceValidation = validateAudiences(audiences);

            if (!audienceValidation.valid) {
                return res.status(400).json({
                    message: audienceValidation.message
                });
            }

            finalAudiences = audienceValidation.audiences;
        }

        const displayName = buildDisplayName({
            entityType,
            firstName,
            lastName,
            organizationName
        });

        if (!displayName) {
            return res.status(400).json({
                message: entityType === "organization"
                    ? "Organization name is required."
                    : "First name or last name is required."
            });
        }

        let finalAssignee = req.user._id;

        // Only admins and brokers can assign contacts to other users.
        if (isPrivileged(req.user) && assignedTo) {
            const assignee = await validateAssignee(assignedTo);

            if (!assignee) {
                return res.status(400).json({
                    message: "The selected assignee does not exist or is inactive."
                });
            }

            finalAssignee = assignee._id;
        }

        if (relationships !== undefined) {
            const relationshipError = await validateRelationships(
                relationships,
                req.user
            );

            if (relationshipError) {
                return res.status(400).json({
                    message: relationshipError
                });
            }
        }

        const contact = await Contact.create({
            entityType,
            firstName,
            lastName,
            organizationName,
            displayName,
            email,
            phone,
            alternatePhone,
            roles,
            relationshipStatus,
            source,
            sourceDetails,
            address: sanitizeAddress(address),
            relationships: relationships || [],
            communicationPreferences:
                sanitizeCommunicationPreferences(
                    communicationPreferences
                ),
            audiences: finalAudiences,
            assignedTo: finalAssignee,
            createdBy: req.user._id
        });

        const populatedContact = await Contact.findById(contact._id)
            .populate("assignedTo", "name email role")
            .populate("createdBy", "name email role");

        return res.status(201).json({
            message: "Contact created successfully.",
            contact: populatedContact
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to create contact."
        );
    }
};

// =========================================
// GET ALL CONTACTS
// =========================================

export const getContacts = async (req, res) => {
    try {
        const {
            search,
            role,
            relationshipStatus,
            source,
            audience,
            assignedTo,
            isArchived = "false",
            page = 1,
            limit = 25
        } = req.query;

        const filters = [];

        filters.push(getContactScope(req.user));

        if (isArchived !== "true" && isArchived !== "false") {
            return res.status(400).json({
                message: "Invalid archive filter."
            });
        }

        filters.push({
            isArchived: isArchived === "true"
        });

        if (role) {
            filters.push({ roles: role });
        }

        if (relationshipStatus) {
            filters.push({ relationshipStatus });
        }

        if (source) {
            filters.push({ source });
        }

        if (audience) {
            if (!AUDIENCES.includes(audience)) {
                return res.status(400).json({
                    message: "Invalid audience filter."
                });
            }

            filters.push({ audiences: audience });
        }

        if (assignedTo) {
            if (!isPrivileged(req.user)) {
                return res.status(403).json({
                    message: "You cannot filter contacts by another user's assignment."
                });
            }

            if (!validateContactId(assignedTo)) {
                return res.status(400).json({
                    message: "Invalid assignee ID."
                });
            }

            filters.push({ assignedTo });
        }

        if (search && search.trim()) {
            const searchRegex = new RegExp(
                escapeRegex(search.trim()),
                "i"
            );

            filters.push({
                $or: [
                    { displayName: searchRegex },
                    { firstName: searchRegex },
                    { lastName: searchRegex },
                    { organizationName: searchRegex },
                    { email: searchRegex },
                    { phone: searchRegex }
                ]
            });
        }

        const filter = combineFilters(...filters);

        const currentPage = Math.max(1, parseInt(page, 10) || 1);
        const pageLimit = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 25)
        );

        const skip = (currentPage - 1) * pageLimit;

        const [contacts, total] = await Promise.all([
            Contact.find(filter)
                .populate("assignedTo", "name email role")
                .populate("createdBy", "name email role")
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(pageLimit)
                .lean(),

            Contact.countDocuments(filter)
        ]);

        return res.status(200).json({
            contacts,
            pagination: {
                total,
                page: currentPage,
                limit: pageLimit,
                pages: Math.ceil(total / pageLimit)
            }
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to retrieve contacts."
        );
    }
};

// =========================================
// GET SINGLE CONTACT
// =========================================

export const getContactById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        const contact = await Contact.findOne(
            combineFilters(
                { _id: id },
                getContactScope(req.user)
            )
        )
            .populate("assignedTo", "name email role")
            .populate("createdBy", "name email role")
            .populate(
                "relationships.contact",
                "displayName entityType email phone"
            );

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        return res.status(200).json({ contact });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to retrieve contact."
        );
    }
};

// =========================================
// UPDATE CONTACT
// =========================================

export const updateContact = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        const contact = await Contact.findOne(
            combineFilters(
                { _id: id },
                getContactScope(req.user)
            )
        );

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        const allowedFields = [
            "entityType",
            "firstName",
            "lastName",
            "organizationName",
            "email",
            "phone",
            "alternatePhone",
            "roles",
            "relationshipStatus",
            "source",
            "sourceDetails"
        ];

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                contact[field] = req.body[field];
            }
        });

        // Audience labels are independent of roles, relationship status,
        // original source, and communication preferences.
        if (req.body.audiences !== undefined) {
            const audienceValidation = validateAudiences(
                req.body.audiences
            );

            if (!audienceValidation.valid) {
                return res.status(400).json({
                    message: audienceValidation.message
                });
            }

            contact.audiences = audienceValidation.audiences;
        }

        if (req.body.address !== undefined) {
            contact.address = sanitizeAddress(req.body.address);
        }

        if (req.body.communicationPreferences !== undefined) {
            contact.communicationPreferences =
                sanitizeCommunicationPreferences(
                    req.body.communicationPreferences
                );
        }

        if (req.body.relationships !== undefined) {
            const relationshipError = await validateRelationships(
                req.body.relationships,
                req.user,
                contact._id
            );

            if (relationshipError) {
                return res.status(400).json({
                    message: relationshipError
                });
            }

            contact.relationships = req.body.relationships;
        }

        // Only admins and brokers can reassign contacts.
        if (
            req.body.assignedTo !== undefined &&
            isPrivileged(req.user)
        ) {
            const assignee = await validateAssignee(
                req.body.assignedTo
            );

            if (!assignee) {
                return res.status(400).json({
                    message: "The selected assignee does not exist or is inactive."
                });
            }

            contact.assignedTo = assignee._id;
        }

        contact.displayName = buildDisplayName(contact);

        if (!contact.displayName) {
            return res.status(400).json({
                message: "A valid contact name is required."
            });
        }

        await contact.save();

        const updatedContact = await Contact.findById(contact._id)
            .populate("assignedTo", "name email role")
            .populate("createdBy", "name email role");

        return res.status(200).json({
            message: "Contact updated successfully.",
            contact: updatedContact
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to update contact."
        );
    }
};

// =========================================
// ARCHIVE CONTACT
// =========================================

export const archiveContact = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        const contact = await Contact.findOne(
            combineFilters(
                { _id: id },
                getContactScope(req.user)
            )
        );

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        contact.isArchived = true;
        contact.archivedAt = new Date();

        await contact.save();

        return res.status(200).json({
            message: "Contact archived successfully.",
            contact
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to archive contact."
        );
    }
};

// =========================================
// RESTORE CONTACT
// =========================================

export const restoreContact = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        const contact = await Contact.findOne(
            combineFilters(
                { _id: id },
                getContactScope(req.user)
            )
        );

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        contact.isArchived = false;
        contact.archivedAt = null;

        await contact.save();

        return res.status(200).json({
            message: "Contact restored successfully.",
            contact
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to restore contact."
        );
    }
};

// =========================================
// PERMANENTLY DELETE CONTACT
// ADMIN ONLY
// =========================================

export const deleteContact = async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return res.status(403).json({
                message: "Administrator access required."
            });
        }

        const { id } = req.params;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        const contact = await Contact.findById(id);

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        await Contact.findByIdAndDelete(id);

        return res.status(200).json({
            message: "Contact permanently deleted."
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to delete contact."
        );
    }
};

// =========================================
// ASSIGN CONTACT
// ADMIN / BROKER ONLY
// =========================================

export const assignContact = async (req, res) => {
    try {
        if (!isPrivileged(req.user)) {
            return res.status(403).json({
                message: "Broker or administrator access required."
            });
        }

        const { id } = req.params;
        const { assignedTo } = req.body;

        if (!validateContactId(id)) {
            return res.status(400).json({
                message: "Invalid contact ID."
            });
        }

        if (!assignedTo || !validateContactId(assignedTo)) {
            return res.status(400).json({
                message: "A valid assignee ID is required."
            });
        }

        const assignee = await validateAssignee(assignedTo);

        if (!assignee) {
            return res.status(400).json({
                message: "The selected assignee does not exist or is inactive."
            });
        }

        const contact = await Contact.findByIdAndUpdate(
            id,
            { assignedTo: assignee._id },
            { new: true, runValidators: true }
        )
            .populate("assignedTo", "name email role")
            .populate("createdBy", "name email role");

        if (!contact) {
            return res.status(404).json({
                message: "Contact not found."
            });
        }

        return res.status(200).json({
            message: "Contact assigned successfully.",
            contact
        });

    } catch (error) {
        return handleControllerError(
            res,
            error,
            "Unable to assign contact."
        );
    }
};
