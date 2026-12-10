import { useMemo, useState } from "react";
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  RefreshCw
} from "lucide-react";

import "./ContactImport.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

const AUDIENCES = [
  "Rental Leads",
  "Instagram",
  "Agent Database",
  "Landlords",
  "Expired"
];

const FIELDS = [
  {
    key: "firstName",
    label: "First Name",
    aliases: [
      "firstname", "first", "fname", "givenname",
      "contactfirstname", "clientfirstname"
    ]
  },
  {
    key: "lastName",
    label: "Last Name",
    aliases: [
      "lastname", "last", "lname", "surname",
      "familyname", "contactlastname", "clientlastname"
    ]
  },
  {
    key: "displayName",
    label: "Full Name",
    aliases: [
      "name", "fullname", "contactname",
      "clientname", "displayname"
    ]
  },
  {
    key: "email",
    label: "Email",
    aliases: [
      "email", "emailaddress", "e-mail",
      "primaryemail", "contactemail", "clientemail"
    ]
  },
  {
    key: "phone",
    label: "Phone",
    aliases: [
      "phone", "phonenumber", "telephone",
      "mobile", "mobilephone", "cell",
      "cellphone", "primaryphone", "contactphone"
    ]
  },
  {
    key: "alternatePhone",
    label: "Alternate Phone",
    aliases: [
      "alternatephone", "otherphone", "secondaryphone",
      "homephone", "workphone"
    ]
  },
  {
    key: "organizationName",
    label: "Company / Organization",
    aliases: [
      "company", "companyname", "organization",
      "organizationname", "business", "businessname"
    ]
  },
  {
    key: "address",
    label: "Street Address",
    aliases: [
      "address", "streetaddress", "mailingaddress",
      "propertyaddress"
    ]
  },
  {
    key: "city",
    label: "City",
    aliases: ["city", "town"]
  },
  {
    key: "state",
    label: "State",
    aliases: ["state", "province"]
  },
  {
    key: "zip",
    label: "ZIP / Postal Code",
    aliases: ["zip", "zipcode", "postalcode"]
  },
  {
    key: "role",
    label: "Contact Role",
    aliases: ["role", "contacttype", "type"]
  },
  {
    key: "relationshipStatus",
    label: "Relationship Status",
    aliases: [
      "relationshipstatus", "clientstatus", "contactstatus"
    ]
  },
  {
    key: "sourceDetails",
    label: "Original Source / Notes",
    aliases: [
      "source", "leadsource", "originalsource",
      "notes", "comments"
    ]
  }
];

const normalizeHeader = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value);
      value = "";
    } else if (
      (char === "\n" || char === "\r") &&
      !insideQuotes
    ) {
      if (char === "\r" && next === "\n") i += 1;

      row.push(value);

      if (row.some((cell) => cell.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value);

  if (row.some((cell) => cell.trim() !== "")) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("The CSV must contain a header row and at least one contact.");
  }

  const headers = rows[0].map((header) => header.trim());

  const records = rows.slice(1).map((cells) => {
    const record = {};

    headers.forEach((header, index) => {
      record[header] = String(cells[index] ?? "").trim();
    });

    return record;
  });

  return { headers, records };
}

function detectMappings(headers) {
  const mapping = {};

  FIELDS.forEach((field) => {
    const match = headers.find((header) => {
      const normalized = normalizeHeader(header);

      return (
        normalized === normalizeHeader(field.label) ||
        field.aliases.some(
          (alias) => normalizeHeader(alias) === normalized
        )
      );
    });

    mapping[field.key] = match || "";
  });

  return mapping;
}

function Stat({ label, value }) {
  return (
    <div className="import-stat">
      <span>{label}</span>
      <strong>{value ?? 0}</strong>
    </div>
  );
}

function ContactImport() {
  const [fileName, setFileName] = useState("");
  const [audience, setAudience] = useState("Rental Leads");
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [preview, setPreview] = useState(null);
  const [importResult, setImportResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);

  const mappedCount = useMemo(
    () => Object.values(mapping).filter(Boolean).length,
    [mapping]
  );

  const hasIdentityField = Boolean(
    mapping.firstName ||
    mapping.lastName ||
    mapping.displayName ||
    mapping.email ||
    mapping.phone ||
    mapping.organizationName
  );

  const handleFile = async (event) => {
    const file = event.target.files?.[0];

    setError("");
    setPreview(null);
    setImportResult(null);
    setStep(1);

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file. Excel files must be saved as CSV first.");
      event.target.value = "";
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCSV(text);

      if (parsed.records.length > 2000) {
        throw new Error("Please split this file into batches of 2,000 rows or fewer.");
      }

      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.records);
      setMapping(detectMappings(parsed.headers));
    } catch (err) {
      setError(err.message || "Unable to read this CSV file.");
      setFileName("");
      setHeaders([]);
      setRows([]);
      setMapping({});
    }
  };

  const updateMapping = (field, value) => {
    setMapping((current) => ({
      ...current,
      [field]: value
    }));

    setPreview(null);
    setImportResult(null);
  };

  const requestPreview = async () => {
    setError("");
    setLoading(true);

    try {
      if (!rows.length) {
        throw new Error("Upload a CSV file first.");
      }

      if (!hasIdentityField) {
        throw new Error(
          "Map at least one name, email, phone, or organization column."
        );
      }

      const token = sessionStorage.getItem("qb_admin_token");

      const response = await fetch(
        `${API_URL}/api/contacts/import/preview`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            audience,
            rows,
            mapping
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to preview import.");
      }

      setPreview(data);
      setStep(3);
    } catch (err) {
      setError(err.message || "Unable to preview import.");
    } finally {
      setLoading(false);
    }
  };

  const confirmImport = async () => {
    if (!preview) return;

    const confirmed = window.confirm(
      `Import contacts into "${audience}"? Only new contacts and existing contacts missing this audience will be changed.`
    );

    if (!confirmed) return;

    setError("");
    setLoading(true);

    try {
      const token = sessionStorage.getItem("qb_admin_token");

      const response = await fetch(
        `${API_URL}/api/contacts/import`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            audience,
            rows,
            mapping
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Import failed.");
      }

      setImportResult(data);
      setStep(4);
    } catch (err) {
      setError(err.message || "Import failed.");
    } finally {
      setLoading(false);
    }
  };

  const resetImport = () => {
    setFileName("");
    setHeaders([]);
    setRows([]);
    setMapping({});
    setPreview(null);
    setImportResult(null);
    setError("");
    setStep(1);
  };

  return (
    <main className="contact-import-page">
      <header className="contact-import-heading">
        <div>
          <p className="contact-import-eyebrow">QB REALTY CRM</p>
          <h1>Import Contacts</h1>
          <p>
            Upload contact lists and organize them into your CRM audiences.
          </p>
        </div>
      </header>

      <div className="import-steps">
        {["Upload", "Map Columns", "Review", "Complete"].map(
          (label, index) => (
            <div
              className={`import-step ${
                step >= index + 1 ? "active" : ""
              }`}
              key={label}
            >
              <span>{index + 1}</span>
              {label}
            </div>
          )
        )}
      </div>

      {error && (
        <div className="import-error">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {step === 1 && (
        <section className="import-panel">
          <h2>Choose an audience</h2>
          <p className="import-muted">
            Every upload must be assigned to one of the five standard audiences.
          </p>

          <div className="import-audience-grid">
            {AUDIENCES.map((item) => (
              <button
                type="button"
                key={item}
                className={`import-audience ${
                  audience === item ? "selected" : ""
                }`}
                onClick={() => setAudience(item)}
              >
                {item}
                {audience === item && <CheckCircle2 size={17} />}
              </button>
            ))}
          </div>

          <label className="import-dropzone">
            <Upload size={28} />
            <strong>Choose a CSV file</strong>
            <span>CSV format · Up to 2,000 contacts per upload</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFile}
            />
          </label>

          {fileName && (
            <div className="import-file">
              <FileSpreadsheet size={20} />
              <div>
                <strong>{fileName}</strong>
                <span>{rows.length} contact rows detected</span>
              </div>
              <CheckCircle2 size={18} />
            </div>
          )}

          <button
            type="button"
            className="import-primary"
            disabled={!rows.length}
            onClick={() => setStep(2)}
          >
            Map CSV Columns <ArrowRight size={17} />
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="import-panel">
          <div className="import-panel-heading">
            <div>
              <h2>Match your CSV columns</h2>
              <p className="import-muted">
                We detected {headers.length} columns. Check the suggested matches.
              </p>
            </div>
            <span className="import-count">{mappedCount} mapped</span>
          </div>

          <div className="import-mapping-list">
            {FIELDS.map((field) => (
              <label className="import-mapping-row" key={field.key}>
                <span>{field.label}</span>
                <select
                  value={mapping[field.key] || ""}
                  onChange={(event) =>
                    updateMapping(field.key, event.target.value)
                  }
                >
                  <option value="">Do not import</option>
                  {headers.map((header) => (
                    <option value={header} key={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="import-actions">
            <button
              type="button"
              className="import-secondary"
              onClick={() => setStep(1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
            <button
              type="button"
              className="import-primary"
              disabled={!hasIdentityField || loading}
              onClick={requestPreview}
            >
              {loading ? "Preparing..." : "Preview Import"}
              {!loading && <ArrowRight size={17} />}
            </button>
          </div>
        </section>
      )}

      {step === 3 && preview && (
        <section className="import-panel">
          <h2>Review your import</h2>
          <p className="import-muted">
            Destination: <strong>{audience}</strong>. No contacts have been changed yet.
          </p>

          <div className="import-stats">
            <Stat label="CSV rows" value={preview.counts.total} />
            <Stat label="New contacts" value={preview.counts.new} />
            <Stat label="Existing contacts" value={preview.counts.existing} />
            <Stat label="Already in audience" value={preview.counts.alreadyInAudience} />
            <Stat label="Duplicate rows" value={preview.counts.duplicateRows} />
            <Stat label="Conflicts" value={preview.counts.conflicts} />
            <Stat label="Skipped" value={preview.counts.skipped} />
          </div>

          <div className="import-review-note">
            <AlertTriangle size={18} />
            Duplicate rows and conflicting email/phone matches will be skipped.
            Existing contact details, roles, relationship statuses, and marketing
            permissions will not be overwritten.
          </div>

          <div className="import-preview-table-wrap">
            <table className="import-preview-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Import result</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((item, index) => (
                  <tr key={`${item.email}-${item.phone}-${index}`}>
                    <td>{item.displayName || "—"}</td>
                    <td>{item.email || "—"}</td>
                    <td>{item.phone || "—"}</td>
                    <td>
                      <span className={`import-result result-${item.result}`}>
                        {item.result.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="import-muted">
            Showing up to 100 rows in the preview.
          </p>

          <div className="import-actions">
            <button
              type="button"
              className="import-secondary"
              onClick={() => setStep(2)}
            >
              <ArrowLeft size={16} /> Back to mapping
            </button>
            <button
              type="button"
              className="import-primary"
              disabled={loading}
              onClick={confirmImport}
            >
              {loading ? "Importing..." : "Confirm Import"}
              {!loading && <CheckCircle2 size={17} />}
            </button>
          </div>
        </section>
      )}

      {step === 4 && importResult && (
        <section className="import-panel import-complete">
          <CheckCircle2 size={42} />
          <h2>Import complete</h2>
          <p>
            Your contacts were processed for the {importResult.audience} audience.
          </p>

          <div className="import-stats">
            <Stat label="Created" value={importResult.created} />
            <Stat label="Updated with audience" value={importResult.updated} />
            <Stat label="Skipped" value={importResult.skipped} />
          </div>

          <button
            type="button"
            className="import-primary"
            onClick={resetImport}
          >
            <RefreshCw size={17} /> Start another import
          </button>
        </section>
      )}
    </main>
  );
}

export default ContactImport;