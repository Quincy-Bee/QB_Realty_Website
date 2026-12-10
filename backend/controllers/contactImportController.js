
import Contact from "../models/Contact.js";

const AUDIENCES = [
  "Rental Leads",
  "Instagram",
  "Agent Database",
  "Landlords",
  "Expired"
];

const normalize = (value) => String(value ?? "").trim();

const normalizeEmail = (value) => normalize(value).toLowerCase();

const normalizePhone = (value) => normalize(value).replace(/\D/g, "");

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getValue = (row, names) => {
  const entry = Object.entries(row).find(([key]) =>
    names.includes(key.toLowerCase().replace(/[^a-z0-9]/g, ""))
  );

  return entry ? normalize(entry[1]) : "";
};

const splitName = (name) => {
  const parts = normalize(name).split(/\s+/).filter(Boolean);

  return {
    firstName: parts.shift() || "",
    lastName: parts.join(" ")
  };
};

const getRoles = (audience, row) => {
  if (audience === "Agent Database") return ["agent"];

  if (audience === "Landlords") return ["landlord"];

  const intent = getValue(row, [
    "buysellrent",
    "clienttype",
    "role",
    "type"
  ]).toLowerCase();

  if (intent.includes("buy")) return ["buyer"];
  if (intent.includes("sell")) return ["seller"];
  if (intent.includes("rent")) return ["tenant"];

  return [];
};

const getRelationshipStatus = (row) => {
  const value = getValue(row, [
    "relationshipstatus",
    "clientstatus",
    "status"
  ]).toLowerCase().replace(/[\s-]+/g, "_");

  const allowed = [
    "lead",
    "active_client",
    "past_client",
    "professional_contact",
    "vendor",
    "inactive",
    "other"
  ];

  return allowed.includes(value) ? value : "lead";
};

const prepareRow = (row, audience) => {
  const name = getValue(row, [
    "name",
    "fullname",
    "ownername",
    "contactname",
    "agentname",
    "displayname"
  ]);

  const email = normalizeEmail(getValue(row, [
    "email",
    "emailaddress"
  ]));

  const phone = getValue(row, [
    "phone",
    "phonenumber",
    "mobile",
    "telephone"
  ]);

  const { firstName, lastName } = splitName(name);

  return {
    name,
    firstName,
    lastName,
    email,
    phone,
    normalizedEmail: normalizeEmail(email),
    normalizedPhone: normalizePhone(phone),
    displayName: name || email || phone,
    roles: getRoles(audience, row),
    relationshipStatus: getRelationshipStatus(row),
    source: audience,
    sourceDetails: JSON.stringify({
      importAudience: audience,
      originalRow: row
    }),
    originalRow: row
  };
};

const findExistingContact = async (contact) => {
  const conditions = [];

  if (contact.normalizedEmail) {
    conditions.push({
      email: {
        $regex: `^${escapeRegex(contact.normalizedEmail)}$`,
        $options: "i"
      }
    });
  }

  if (contact.normalizedPhone) {
    conditions.push(
      { phone: contact.phone },
      { alternatePhone: contact.phone }
    );
  }

  if (!conditions.length) return null;

  return Contact.findOne({ $or: conditions });
};

const validateRequest = (req, res) => {
  if (!["admin", "broker"].includes(req.user?.role)) {
    res.status(403).json({
      message: "Broker or administrator access required."
    });
    return false;
  }

  const { audience, rows } = req.body;

  if (!AUDIENCES.includes(audience)) {
    res.status(400).json({ message: "Invalid audience." });
    return false;
  }

  if (!Array.isArray(rows) || !rows.length || rows.length > 2000) {
    res.status(400).json({
      message: "Upload between 1 and 2,000 rows."
    });
    return false;
  }

  return true;
};

// =========================================
// PREVIEW IMPORT
// No database writes
// =========================================

export const previewContactImport = async (req, res) => {
  try {
    if (!validateRequest(req, res)) return;

    const { audience, rows } = req.body;

    const seen = new Set();

    const results = {
      total: rows.length,
      newContacts: 0,
      existingContacts: 0,
      alreadyInAudience: 0,
      duplicateRows: 0,
      skipped: 0,
      preview: []
    };

    for (let index = 0; index < rows.length; index += 1) {
      const contact = prepareRow(rows[index] || {}, audience);

      if (!contact.name && !contact.email && !contact.phone) {
        results.skipped += 1;
        continue;
      }

      const keys = [];

      if (contact.normalizedEmail) {
        keys.push(`email:${contact.normalizedEmail}`);
      }

      if (contact.normalizedPhone) {
        keys.push(`phone:${contact.normalizedPhone}`);
      }

      if (keys.some((key) => seen.has(key))) {
        results.duplicateRows += 1;
        continue;
      }

      keys.forEach((key) => seen.add(key));

      const existing = await findExistingContact(contact);

      let action = "create";

      if (existing) {
        results.existingContacts += 1;

        if ((existing.audiences || []).includes(audience)) {
          results.alreadyInAudience += 1;
          action = "skip";
        } else {
          action = "add_audience";
        }
      } else {
        results.newContacts += 1;
      }

      if (results.preview.length < 100) {
        results.preview.push({
          row: index + 2,
          name: contact.displayName,
          email: contact.email,
          phone: contact.phone,
          action
        });
      }
    }

    return res.status(200).json({
      message: "Import preview generated.",
      results
    });
  } catch (error) {
    console.error("Contact import preview failed:", error);

    return res.status(500).json({
      message: "Unable to generate import preview.",
      error: error.message
    });
  }
};

// =========================================
// BULK IMPORT
// =========================================

export const bulkImportContacts = async (req, res) => {
  try {
    if (!validateRequest(req, res)) return;

    const { audience, rows } = req.body;

    const results = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: []
    };

    const seen = new Set();

    for (let index = 0; index < rows.length; index += 1) {
      try {
        const contact = prepareRow(rows[index] || {}, audience);

        if (!contact.name && !contact.email && !contact.phone) {
          results.skipped += 1;
          results.errors.push({
            row: index + 2,
            message: "No name, email, or phone number."
          });
          continue;
        }

        const keys = [];

        if (contact.normalizedEmail) {
          keys.push(`email:${contact.normalizedEmail}`);
        }

        if (contact.normalizedPhone) {
          keys.push(`phone:${contact.normalizedPhone}`);
        }

        if (keys.some((key) => seen.has(key))) {
          results.skipped += 1;
          continue;
        }

        keys.forEach((key) => seen.add(key));

        const existing = await findExistingContact(contact);

        if (existing) {
          const audiences = existing.audiences || [];

          if (!audiences.includes(audience)) {
            existing.audiences = [...audiences, audience];
            await existing.save();
            results.updated += 1;
          } else {
            results.skipped += 1;
          }

          continue;
        }

        const userId = req.user?._id;

        if (!userId) {
          throw new Error("Authenticated user ID is missing.");
        }

        await Contact.create({
          entityType: "person",
          firstName: contact.firstName,
          lastName: contact.lastName,
          displayName: contact.displayName,
          email: contact.email,
          phone: contact.phone,
          roles: contact.roles,
          relationshipStatus: contact.relationshipStatus,
          source: contact.source,
          sourceDetails: contact.sourceDetails,
          audiences: [audience],
          communicationPreferences: {
            emailMarketing: {
              status: "unknown"
            },
            smsMarketing: {
              status: "unknown"
            }
          },
          assignedTo: userId,
          createdBy: userId
        });

        results.created += 1;
      } catch (error) {
        results.errors.push({
          row: index + 2,
          message: error.message || "Unable to import row."
        });
      }
    }

    return res.status(200).json({
      message: "Import completed.",
      results
    });
  } catch (error) {
    console.error("Bulk contact import failed:", error);

    return res.status(500).json({
      message: "Bulk import failed.",
      error: error.message
    });
  }
};
