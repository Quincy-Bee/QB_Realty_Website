
import ReachoutAgent from "../models/ReachoutAgent.js";
import { parse } from "csv-parse/sync";

const MAX_ROWS = 100000;
const BATCH_SIZE = 500;

const BOROUGHS = {
  "NEW YORK": "Manhattan",
  "MANHATTAN": "Manhattan",
  "KINGS": "Brooklyn",
  "BROOKLYN": "Brooklyn",
  "QUEENS": "Queens",
  "BRONX": "The Bronx",
  "THE BRONX": "The Bronx",
  "RICHMOND": "Staten Island",
  "STATEN ISLAND": "Staten Island"
};

const ALLOWED_LICENSE_TYPES = [
  "REAL ESTATE SALESPERSON",
  "ASSOCIATE BROKER",
  "INDIVIDUAL BROKER"
];

const clean = (value) => String(value ?? "").trim();

const normalizeHeader = (value) =>
  clean(value).toLowerCase().replace(/[^a-z0-9]/g, "");

const normalizeLicense = (value) =>
  clean(value).toUpperCase().replace(/\s+/g, "");

const getValue = (row, ...names) => {
  const keys = Object.keys(row);

  for (const name of names) {
    const match = keys.find(
      (key) => normalizeHeader(key) === normalizeHeader(name)
    );

    if (match && clean(row[match])) return clean(row[match]);
  }

  return "";
};

function parseExpiration(value) {
  const input = clean(value);

  if (!input) return null;

  let match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (match) {
    const [, month, day, year] = match;
    const date = new Date(
      Date.UTC(Number(year), Number(month) - 1, Number(day))
    );

    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 ||
      date.getUTCDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  match = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (match) {
    const [, year, month, day] = match;
    const date = new Date(
      Date.UTC(Number(year), Number(month) - 1, Number(day))
    );

    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 ||
      date.getUTCDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  return null;
}

function splitLicenseHolder(value) {
  const parts = clean(value).split(/\s+/).filter(Boolean);

  if (!parts.length) {
    return { firstName: "", lastName: "" };
  }

  return {
    firstName: parts.slice(1).join(" "),
    lastName: parts[0]
  };
}

function prepareRow(row, preparedFile) {
  const licenseNumber = normalizeLicense(
    getValue(row, "licenseNumber", "License Number")
  );

  const licenseHolderName = getValue(
    row,
    "licenseHolderName",
    "License Holder Name"
  );

  const suppliedFirstName = getValue(row, "firstName");
  const suppliedLastName = getValue(row, "lastName");

  const split = splitLicenseHolder(licenseHolderName);

  const firstName = suppliedFirstName || split.firstName;
  const lastName = suppliedLastName || split.lastName;

  const state = getValue(
    row,
    "state",
    "Business State"
  ).toUpperCase();

  const rawCounty = getValue(row, "county", "County").toUpperCase();

  const boroughInput = getValue(row, "borough");
  const borough =
    BOROUGHS[boroughInput.toUpperCase()] ||
    BOROUGHS[rawCounty] ||
    "";

  const licenseType = getValue(
    row,
    "licenseType",
    "License Type"
  ).toUpperCase().replace(/\s+/g, " ");

  const expirationValue = getValue(
    row,
    "licenseExpirationDate",
    "License Expiration Date"
  );

  const expiration = parseExpiration(expirationValue);

  const errors = [];

  if (!licenseNumber) errors.push("Missing license number.");
  if (!licenseHolderName && !firstName && !lastName) {
    errors.push("Missing license holder name.");
  }
  if (!state || state !== "NY") errors.push("Not a New York business address.");
  if (!borough) errors.push("Not in one of the five NYC boroughs.");

  if (!ALLOWED_LICENSE_TYPES.includes(licenseType)) {
    errors.push("License type is not an individual agent license.");
  }

  if (expirationValue && !expiration) {
    errors.push("Invalid license expiration date.");
  }

  if (!expirationValue && !preparedFile) {
    errors.push("Missing license expiration date.");
  }

  if (expiration) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (expiration < today) {
      errors.push("License is expired.");
    }
  }

  return {
    record: {
      firstName,
      lastName,
      licenseHolderName:
        licenseHolderName ||
        [firstName, lastName].filter(Boolean).join(" "),
      brokerage: getValue(row, "brokerage", "Business Name"),
      businessAddress1: getValue(
        row,
        "businessAddress1",
        "Business Address 1"
      ),
      businessAddress2: getValue(
        row,
        "businessAddress2",
        "Business Address 2"
      ),
      city: getValue(row, "city", "Business City"),
      state,
      zip: getValue(row, "zip", "Business Zip"),
      county: borough,
      borough,
      licenseNumber,
      licenseType,
      email: clean(getValue(row, "email")).toLowerCase(),
      phone: clean(getValue(row, "phone")),
      status: "New",
      isArchived: false
    },
    licenseNumber,
    errors
  };
}

function readUploadedFile(file) {
  if (!file) {
    throw new Error("Please select a CSV file.");
  }

  if (!file.originalname.toLowerCase().endsWith(".csv")) {
    throw new Error("Only CSV files are accepted.");
  }

  const rows = parse(file.buffer, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
    relax_column_count: true,
    max_record_size: 100000
  });

  if (!rows.length) {
    throw new Error("The CSV file contains no data rows.");
  }

  if (rows.length > MAX_ROWS) {
    throw new Error(`The maximum import size is ${MAX_ROWS} rows.`);
  }

  const headers = Object.keys(rows[0] || {});
  const preparedFile =
    headers.some((header) => normalizeHeader(header) === "borough") &&
    headers.some((header) => normalizeHeader(header) === "licenseholdername");

  return { rows, preparedFile };
}

async function analyzeRows(rows, preparedFile) {
  const seen = new Set();
  const valid = [];
  const invalid = [];
  const duplicates = [];

  for (const row of rows) {
    const prepared = prepareRow(row, preparedFile);

    if (prepared.errors.length) {
      invalid.push({
        licenseNumber: prepared.licenseNumber,
        name: prepared.record.licenseHolderName,
        errors: prepared.errors
      });
      continue;
    }

    if (seen.has(prepared.licenseNumber)) {
      duplicates.push({
        licenseNumber: prepared.licenseNumber,
        name: prepared.record.licenseHolderName,
        reason: "Duplicate license number in uploaded file."
      });
      continue;
    }

    seen.add(prepared.licenseNumber);
    valid.push(prepared.record);
  }

  const existingLicenses = new Set();

  for (let index = 0; index < valid.length; index += 1000) {
    const batch = valid.slice(index, index + 1000);
    const licenseNumbers = batch.map((item) => item.licenseNumber);

    const existing = await ReachoutAgent.find({
      licenseNumber: { $in: licenseNumbers }
    })
      .select("licenseNumber")
      .lean();

    existing.forEach((item) => {
      existingLicenses.add(normalizeLicense(item.licenseNumber));
    });
  }

  const newRecords = valid.filter(
    (item) => !existingLicenses.has(item.licenseNumber)
  );

  const existingCount = valid.length - newRecords.length;

  return {
    valid,
    newRecords,
    invalid,
    duplicates,
    existingCount,
    counts: {
      total: rows.length,
      new: newRecords.length,
      existing: existingCount,
      duplicateRows: duplicates.length,
      invalid: invalid.length
    }
  };
}

function canImport(user) {
  return ["admin", "broker"].includes(user?.role);
}

export const previewReachoutImport = async (req, res) => {
  try {
    if (!canImport(req.user)) {
      return res.status(403).json({
        message: "Broker or administrator access required."
      });
    }

    const { rows, preparedFile } = readUploadedFile(req.file);
    const analysis = await analyzeRows(rows, preparedFile);

    return res.status(200).json({
      message: "Reachout import preview completed. No records were changed.",
      counts: analysis.counts,
      preview: analysis.newRecords.slice(0, 100),
      invalidPreview: analysis.invalid.slice(0, 25),
      duplicatePreview: analysis.duplicates.slice(0, 25)
    });
  } catch (error) {
    console.error("Reachout import preview error:", error);

    return res.status(400).json({
      message: error.message || "Unable to preview the CSV file."
    });
  }
};

export const bulkImportReachoutAgents = async (req, res) => {
  try {
    if (!canImport(req.user)) {
      return res.status(403).json({
        message: "Broker or administrator access required."
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        message: "Unable to identify the authenticated user."
      });
    }

    const { rows, preparedFile } = readUploadedFile(req.file);
    const analysis = await analyzeRows(rows, preparedFile);

    let created = 0;
    let existing = analysis.existingCount;

    for (
      let index = 0;
      index < analysis.newRecords.length;
      index += BATCH_SIZE
    ) {
      const batch = analysis.newRecords.slice(
        index,
        index + BATCH_SIZE
      );

      const operations = batch.map((record) => ({
        updateOne: {
          filter: { licenseNumber: record.licenseNumber },
          update: {
            $setOnInsert: {
              ...record,
              assignedTo: req.user._id,
              createdBy: req.user._id
            }
          },
          upsert: true
        }
      }));

      const result = await ReachoutAgent.bulkWrite(operations, {
        ordered: false
      });

      created += result.upsertedCount || 0;
      existing += result.matchedCount || 0;
    }

    return res.status(200).json({
      message: "Reachout directory import completed.",
      created,
      existing,
      duplicateRows: analysis.duplicates.length,
      invalid: analysis.invalid.length,
      totalRows: rows.length
    });
  } catch (error) {
    console.error("Reachout bulk import error:", error);

    return res.status(500).json({
      message: "Unable to complete the Reachout import."
    });
  }
};
