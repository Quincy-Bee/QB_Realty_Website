import Contact from "../models/Contact.js";

const AUDIENCES = [
    "Rental Leads",
    "Agent Database",
    "Landlords",
    "Expired"
];

const clean = (value) => String(value ?? "").trim();

const normalizeEmail = (value) => clean(value).toLowerCase();

const normalizePhone = (value) => clean(value).replace(/\D/g, "");

const splitName = (name = "") => {
    const parts = clean(name).split(/\s+/).filter(Boolean);
    if (!parts.length) return { firstName: "", lastName: "" };
    if (parts.length === 1) return { firstName: parts[0], lastName: "" };
    return {
        firstName: parts.slice(0, -1).join(" "),
        lastName: parts.at(-1)
    };
};

const enumValues = (path) => {
    const schemaPath = Contact.schema.path(path);
    if (!schemaPath) return [];
    if (Array.isArray(schemaPath.enumValues) && schemaPath.enumValues.length) {
        return schemaPath.enumValues;
    }
    if (schemaPath.caster?.enumValues?.length) return schemaPath.caster.enumValues;
    return [];
};

const chooseEnum = (path, preferred, fallback = "") => {
    const values = enumValues(path);
    if (!values.length) return preferred;
    return values.includes(preferred) ? preferred : (values.includes(fallback) ? fallback : values[0]);
};

const buildContact = (row, user) => {
    const name = clean(row.name || row.displayName || row.organizationName);
    const { firstName, lastName } = splitName(name);
    const entityType = clean(row.entityType) === "organization" ? "organization" : "person";
    const rolesAllowed = enumValues("roles");
    let roles = Array.isArray(row.roles) ? row.roles : [row.role].filter(Boolean);
    roles = roles.map((role) => {
        const value = clean(role).toLowerCase();
        if (value === "renter" && rolesAllowed.includes("tenant")) return "tenant";
        return value;
    }).filter(Boolean);
    if (rolesAllowed.length) roles = roles.filter((role) => rolesAllowed.includes(role));
    const status = chooseEnum("relationshipStatus", clean(row.relationshipStatus) || "lead", "lead");
    const source = chooseEnum("source", "import", "other");

    const sourceDetails = [
        `Audience: ${clean(row.audience)}`,
        `Imported from: ${clean(row.importSource)}`,
        clean(row.sourceDetails),
        clean(row.notes)
    ].filter(Boolean).join("\n");

    const contact = {
        entityType,
        firstName: entityType === "person" ? clean(row.firstName) || firstName : "",
        lastName: entityType === "person" ? clean(row.lastName) || lastName : "",
        organizationName: entityType === "organization" ? name : "",
        displayName: name,
        email: normalizeEmail(row.email),
        phone: clean(row.phone),
        alternatePhone: clean(row.alternatePhone),
        roles,
        relationshipStatus: status,
        source,
        sourceDetails,
        audience: clean(row.audience),
        importSource: clean(row.importSource),
        importNotes: clean(row.notes),
        address: {
            street: clean(row.address?.street || row.address),
            apartment: clean(row.address?.apartment),
            city: clean(row.address?.city),
            state: clean(row.address?.state),
            zipCode: clean(row.address?.zipCode),
            country: clean(row.address?.country) || "United States"
        },
        relationships: [],
        communicationPreferences: {
            emailMarketing: { status: "unknown", consentDate: null, consentSource: "" },
            smsMarketing: { status: "unknown", consentDate: null, consentSource: "" }
        },
        assignedTo: user._id,
        createdBy: user._id,
        isArchived: false
    };

    if (!contact.displayName && contact.email) contact.displayName = contact.email;
    if (!contact.displayName && contact.phone) contact.displayName = contact.phone;
    return contact;
};

export const importContacts = async (req, res) => {
    try {
        const { records } = req.body || {};
        if (!Array.isArray(records) || records.length === 0) {
            return res.status(400).json({ message: "No contact records were provided." });
        }
        if (records.length > 2000) {
            return res.status(400).json({ message: "Import is limited to 2,000 records per batch." });
        }

        // Keep audience metadata queryable even if the original schema did not define it.
        const additions = {};
        if (!Contact.schema.path("audience")) additions.audience = { type: String, enum: AUDIENCES, index: true };
        if (!Contact.schema.path("importSource")) additions.importSource = { type: String, default: "" };
        if (!Contact.schema.path("importNotes")) additions.importNotes = { type: String, default: "" };
        if (Object.keys(additions).length) Contact.schema.add(additions);

        const existing = await Contact.find({
            $or: records.flatMap((row) => {
                const clauses = [];
                if (normalizeEmail(row.email)) clauses.push({ email: normalizeEmail(row.email) });
                const phone = normalizePhone(row.phone);
                if (phone) clauses.push({ phone: new RegExp(phone.slice(-10)) });
                return clauses;
            })
        }).select("email phone displayName").lean();

        const existingEmails = new Set(existing.map((c) => normalizeEmail(c.email)).filter(Boolean));
        const existingPhones = new Set(existing.map((c) => normalizePhone(c.phone)).filter(Boolean));
        const batchEmails = new Set();
        const batchPhones = new Set();

        const created = [];
        const duplicates = [];
        const rejected = [];

        for (let index = 0; index < records.length; index += 1) {
            const row = records[index] || {};
            const audience = clean(row.audience);
            if (!AUDIENCES.includes(audience)) {
                rejected.push({ row: index + 1, reason: "Invalid audience." });
                continue;
            }

            const email = normalizeEmail(row.email);
            const phone = normalizePhone(row.phone);
            const name = clean(row.name || row.displayName || row.organizationName);
            if (!name && !email && !phone) {
                rejected.push({ row: index + 1, reason: "Missing name, email, and phone." });
                continue;
            }

            const duplicateByEmail = email && (existingEmails.has(email) || batchEmails.has(email));
            const duplicateByPhone = phone && (existingPhones.has(phone) || batchPhones.has(phone));
            if (duplicateByEmail || duplicateByPhone) {
                duplicates.push({
                    row: index + 1,
                    name: name || email || phone,
                    matchedBy: duplicateByEmail ? "email" : "phone"
                });
                continue;
            }

            const contactData = buildContact(row, req.user);
            try {
                const contact = await Contact.create(contactData);
                created.push({ id: contact._id, name: contact.displayName, audience });
                if (email) batchEmails.add(email);
                if (phone) batchPhones.add(phone);
            } catch (error) {
                rejected.push({ row: index + 1, reason: error.message || "Contact validation failed." });
            }
        }

        return res.status(200).json({
            message: "Import processed.",
            summary: {
                received: records.length,
                imported: created.length,
                duplicates: duplicates.length,
                rejected: rejected.length
            },
            created,
            duplicates,
            rejected
        });
    } catch (error) {
        console.error("Contact import error:", error);
        return res.status(500).json({ message: "Unable to import contacts." });
    }
};

export default importContacts;
