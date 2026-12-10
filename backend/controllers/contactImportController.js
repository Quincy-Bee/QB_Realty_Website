
import Contact from "../models/Contact.js";

const AUDIENCES = [
    "Rental Leads",
    "Instagram",
    "Agent Database",
    "Landlords",
    "Expired"
];

const MAX_ROWS = 2000;

const VALID_ROLES = [
    "buyer",
    "seller",
    "tenant",
    "landlord",
    "agent",
    "broker",
    "vendor",
    "property_manager",
    "other"
];

const VALID_STATUSES = [
    "lead",
    "active_client",
    "past_client",
    "professional_contact",
    "vendor",
    "inactive",
    "other"
];

const clean = (value) => String(value ?? "").trim();

const normalizeHeader = (value) =>
    clean(value).toLowerCase().replace(/[^a-z0-9]/g, "");

const normalizeEmail = (value) =>
    clean(value).toLowerCase();

const normalizePhone = (value) =>
    clean(value).replace(/\D/g, "");

const FIELD_ALIASES = {
    firstName: ["firstname", "first", "fname", "givenname"],
    lastName: ["lastname", "last", "lname", "surname", "familyname"],
    displayName: ["name", "fullname", "contactname", "clientname", "displayname"],
    organizationName: ["company", "companyname", "organization", "organizationname", "business"],
    email: ["email", "emailaddress", "primaryemail", "contactemail"],
    phone: ["phone", "phonenumber", "telephone", "mobile", "mobilephone", "cell", "cellphone", "primaryphone"],
    alternatePhone: ["alternatephone", "otherphone", "secondaryphone", "homephone", "workphone"],
    source: ["source", "leadsource", "originalsource", "importsource"],
    sourceDetails: ["sourcedetails", "notes", "comments", "description"],
    relationshipStatus: ["relationshipstatus", "clientstatus", "contactstatus"],
    role: ["role", "contacttype", "type"],
    address: ["address", "streetaddress", "mailingaddress", "propertyaddress"],
    apartment: ["apartment", "unit", "apt", "suite"],
    city: ["city", "town"],
    state: ["state", "province"],
    zipCode: ["zip", "zipcode", "postalcode", "postcode"],
    country: ["country"],
    emailMarketing: ["emailmarketing", "emailconsent", "emailpermission"],
    smsMarketing: ["smsmarketing", "smsconsent", "smspermission"]
};

function splitName(value) {
    const parts = clean(value).split(/\s+/).filter(Boolean);

    return {
        firstName: parts[0] || "",
        lastName: parts.slice(1).join(" ")
    };
}

function parseRole(value) {
    const normalized = normalizeHeader(value);

    const aliases = {
        propertymanager: "property_manager",
        renter: "tenant"
    };

    const role = aliases[normalized] || normalized;

    return VALID_ROLES.includes(role) ? role : null;
}

function parseStatus(value) {
    const normalized = normalizeHeader(value);

    const aliases = {
        activeclient: "active_client",
        currentclient: "active_client",
        pastclient: "past_client",
        formerclient: "past_client",
        professionalcontact: "professional_contact"
    };

    const status = aliases[normalized] || normalized;

    return VALID_STATUSES.includes(status) ? status : null;
}

function parseConsent(value) {
    const normalized = normalizeHeader(value);

    if (["optedin", "yes", "true", "subscribed", "consented"].includes(normalized)) {
        return "opted_in";
    }

    if (["optedout", "no", "false", "unsubscribed", "withdrawn"].includes(normalized)) {
        return "opted_out";
    }

    return "unknown";
}

function getValue(row, mapping, field) {
    const header = mapping?.[field];

    if (!header) return "";

    return clean(row[header]);
}

function prepareContact(row, mapping) {
    let firstName = getValue(row, mapping, "firstName");
    let lastName = getValue(row, mapping, "lastName");

    const fullName = getValue(row, mapping, "displayName");

    if (!firstName && !lastName && fullName) {
        const split = splitName(fullName);
        firstName = split.firstName;
        lastName = split.lastName;
    }

    const organizationName = getValue(row, mapping, "organizationName");

    const displayName =
        organizationName ||
        [firstName, lastName].filter(Boolean).join(" ");

    const email = normalizeEmail(getValue(row, mapping, "email"));
    const phone = normalizePhone(getValue(row, mapping, "phone"));
    const alternatePhone = normalizePhone(
        getValue(row, mapping, "alternatePhone")
    );

    const importedRole = parseRole(getValue(row, mapping, "role"));
    const importedStatus = parseStatus(
        getValue(row, mapping, "relationshipStatus")
    );

    const emailMarketing = parseConsent(
        getValue(row, mapping, "emailMarketing")
    );

    const smsMarketing = parseConsent(
        getValue(row, mapping, "smsMarketing")
    );

    return {
        entityType: organizationName && !firstName && !lastName
            ? "organization"
            : "person",

        firstName,
        lastName,
        organizationName,
        displayName,

        email,
        phone,
        alternatePhone,

        roles: importedRole ? [importedRole] : [],
        relationshipStatus: importedStatus || "lead",

        source: getValue(row, mapping, "source") || "csv_import",
        sourceDetails: getValue(row, mapping, "sourceDetails"),

        address: {
            street: getValue(row, mapping, "address"),
            apartment: getValue(row, mapping, "apartment"),
            city: getValue(row, mapping, "city"),
            state: getValue(row, mapping, "state"),
            zipCode: getValue(row, mapping, "zipCode"),
            country: getValue(row, mapping, "country") || "United States"
        },

        communicationPreferences: {
            emailMarketing: { status: emailMarketing },
            smsMarketing: { status: smsMarketing }
        }
    };
}

function isUsefulContact(contact) {
    return Boolean(
        contact.displayName ||
        contact.email ||
        contact.phone ||
        contact.alternatePhone
    );
}

function validateRequest(req) {
    const { audience, rows, mapping } = req.body || {};

    if (!AUDIENCES.includes(audience)) {
        return "Choose one of the five approved CRM audiences.";
    }

    if (!Array.isArray(rows) || !rows.length) {
        return "Upload a CSV containing contact rows.";
    }

    if (rows.length > MAX_ROWS) {
        return `Imports are limited to ${MAX_ROWS} rows at a time.`;
    }

    if (!mapping || typeof mapping !== "object" || Array.isArray(mapping)) {
        return "Column mappings are required.";
    }

    return null;
}

function buildIndexes(contacts) {
    const emails = new Map();
    const phones = new Map();

    for (const contact of contacts) {
        const email = normalizeEmail(contact.email);

        if (email) {
            if (!emails.has(email)) emails.set(email, []);
            emails.get(email).push(contact);
        }

        for (const number of [
            normalizePhone(contact.phone),
            normalizePhone(contact.alternatePhone)
        ]) {
            if (!number) continue;

            if (!phones.has(number)) phones.set(number, []);
            phones.get(number).push(contact);
        }
    }

    return { emails, phones };
}

function findMatches(contact, indexes) {
    const emailMatches = contact.email
        ? indexes.emails.get(contact.email) || []
        : [];

    const incomingPhones = [
        normalizePhone(contact.phone),
        normalizePhone(contact.alternatePhone)
    ].filter(Boolean);

    const phoneMatches = incomingPhones.flatMap(
        (number) => indexes.phones.get(number) || []
    );

    const emailIds = new Set(
        emailMatches.map((item) => String(item._id))
    );

    const phoneIds = new Set(
        phoneMatches.map((item) => String(item._id))
    );

    const allIds = new Set([...emailIds, ...phoneIds]);

    if (
        emailIds.size > 1 ||
        phoneIds.size > 1 ||
        (
            emailIds.size &&
            phoneIds.size &&
            ![...emailIds].some((id) => phoneIds.has(id))
        )
    ) {
        return { contact: null, conflict: true };
    }

    if (allIds.size > 1) {
        return { contact: null, conflict: true };
    }

    if (!allIds.size) {
        return { contact: null, conflict: false };
    }

    const match = [...emailMatches, ...phoneMatches].find(
        (item) => allIds.has(String(item._id))
    );

    return { contact: match || null, conflict: false };
}

function findDuplicateRows(contacts) {
    const seenEmails = new Map();
    const seenPhones = new Map();
    const duplicates = new Set();

    contacts.forEach((contact, index) => {
        const email = contact.email;

        const phones = [
            normalizePhone(contact.phone),
            normalizePhone(contact.alternatePhone)
        ].filter(Boolean);

        if (email) {
            if (seenEmails.has(email)) {
                duplicates.add(index);
                duplicates.add(seenEmails.get(email));
            } else {
                seenEmails.set(email, index);
            }
        }

        for (const phone of phones) {
            if (seenPhones.has(phone)) {
                duplicates.add(index);
                duplicates.add(seenPhones.get(phone));
            } else {
                seenPhones.set(phone, index);
            }
        }
    });

    return duplicates;
}

async function getImportAnalysis(rows, audience) {
    const prepared = rows.map((row) => ({
        ...row,
        _useful: isUsefulContact(row)
    }));

    const usefulRows = prepared.filter((row) => row._useful);
    const duplicateIndexes = findDuplicateRows(usefulRows);

    const existingContacts = await Contact.find({
        $or: [
            { email: { $exists: true, $ne: "" } },
            { phone: { $exists: true, $ne: "" } },
            { alternatePhone: { $exists: true, $ne: "" } }
        ]
    })
        .select(
            "_id displayName email phone alternatePhone audiences"
        )
        .lean();

    const indexes = buildIndexes(existingContacts);

    const results = usefulRows.map((contact, index) => {
        if (duplicateIndexes.has(index)) {
            return {
                ...contact,
                result: "duplicate",
                message: "This record duplicates another row in the uploaded CSV."
            };
        }

        const match = findMatches(contact, indexes);

        if (match.conflict) {
            return {
                ...contact,
                result: "conflict",
                message: "Email and phone match different existing contacts."
            };
        }

        if (match.contact) {
            const alreadyInAudience = (
                match.contact.audiences || []
            ).includes(audience);

            return {
                ...contact,
                result: alreadyInAudience
                    ? "already_in_audience"
                    : "existing",
                existingContactId: String(match.contact._id),
                existingName: match.contact.displayName
            };
        }

        return {
            ...contact,
            result: "new"
        };
    });

    return {
        results,
        counts: {
            total: rows.length,
            new: results.filter((item) => item.result === "new").length,
            existing: results.filter((item) => item.result === "existing").length,
            alreadyInAudience: results.filter(
                (item) => item.result === "already_in_audience"
            ).length,
            duplicateRows: results.filter(
                (item) => item.result === "duplicate"
            ).length,
            conflicts: results.filter(
                (item) => item.result === "conflict"
            ).length,
            skipped: rows.length - usefulRows.length
        }
    };
}

function canImport(user) {
    return ["admin", "broker"].includes(user?.role);
}

export const previewContactImport = async (req, res) => {
    try {
        if (!canImport(req.user)) {
            return res.status(403).json({
                message: "Broker or administrator access required."
            });
        }

        const validationError = validateRequest(req);

        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const { audience, rows, mapping } = req.body;

        const preparedRows = rows.map((row) =>
            prepareContact(row, mapping)
        );

        const analysis = await getImportAnalysis(
            preparedRows,
            audience
        );

        return res.status(200).json({
            message: "Duplicate check completed. No contacts were changed.",
            audience,
            counts: analysis.counts,
            preview: analysis.results.slice(0, 100)
        });
    } catch (error) {
        console.error("Contact import preview error:", error);

        return res.status(500).json({
            message: "Unable to generate the import preview."
        });
    }
};

export const bulkImportContacts = async (req, res) => {
    try {
        if (!canImport(req.user)) {
            return res.status(403).json({
                message: "Broker or administrator access required."
            });
        }

        const validationError = validateRequest(req);

        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        if (!req.user?._id) {
            return res.status(401).json({
                message: "Unable to identify the authenticated user."
            });
        }

        const { audience, rows, mapping } = req.body;

        const preparedRows = rows.map((row) =>
            prepareContact(row, mapping)
        );

        // Recheck the database immediately before importing.
        const analysis = await getImportAnalysis(
            preparedRows,
            audience
        );

        if (analysis.counts.conflicts > 0) {
            return res.status(409).json({
                message: "Resolve email/phone conflicts before importing.",
                counts: analysis.counts,
                preview: analysis.results.slice(0, 100)
            });
        }

        let created = 0;
        let updated = 0;
        let skipped = 0;
        let failed = 0;

        for (const item of analysis.results) {
            if (
                item.result === "duplicate" ||
                item.result === "already_in_audience"
            ) {
                skipped += 1;
                continue;
            }

            try {
                if (item.result === "existing") {
                    const contact = await Contact.findById(
                        item.existingContactId
                    );

                    if (!contact) {
                        skipped += 1;
                        continue;
                    }

                    if (!contact.audiences.includes(audience)) {
                        contact.audiences.push(audience);
                        await contact.save();
                        updated += 1;
                    } else {
                        skipped += 1;
                    }

                    continue;
                }

                if (item.result === "new") {
                    const newContact = new Contact({
                        entityType: item.entityType,
                        firstName: item.firstName,
                        lastName: item.lastName,
                        displayName: item.displayName,
                        organizationName: item.organizationName,
                        email: item.email,
                        phone: item.phone,
                        alternatePhone: item.alternatePhone,
                        roles: item.roles,
                        relationshipStatus: item.relationshipStatus,
                        source: item.source,
                        sourceDetails: item.sourceDetails,
                        address: item.address,
                        communicationPreferences: item.communicationPreferences,
                        audiences: [audience],
                        createdBy: req.user._id
                    });

                    await newContact.save();
                    created += 1;
                }
            } catch (rowError) {
                failed += 1;
                console.error(
                    "Contact import row failed:",
                    item.displayName,
                    rowError
                );
            }
        }

        return res.status(200).json({
            message: "Contact import completed.",
            audience,
            created,
            updated,
            skipped,
            failed,
            conflicts: analysis.counts.conflicts,
            duplicateRows: analysis.counts.duplicateRows
        });
    } catch (error) {
        console.error("Bulk contact import error:", error);

        return res.status(500).json({
            message: "Unable to complete the contact import."
        });
    }
};
