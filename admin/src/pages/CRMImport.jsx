
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    Upload,
    FileSpreadsheet,
    Users,
    CheckCircle,
    AlertCircle,
    RefreshCw
} from "lucide-react";

import "./CRMImport.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

const AUDIENCES = [
    "Rental Leads",
    "Instagram",
    "Agent Database",
    "Landlords",
    "Expired"
];

const FIELDS = [
    { key: "firstName", label: "First Name" },
    { key: "lastName", label: "Last Name" },
    { key: "displayName", label: "Full Name" },
    { key: "organizationName", label: "Organization / Company" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "alternatePhone", label: "Alternate Phone" },
    { key: "role", label: "Contact Role" },
    { key: "relationshipStatus", label: "Relationship Status" },
    { key: "source", label: "Original Source" },
    { key: "sourceDetails", label: "Source Details / Notes" },
    { key: "address", label: "Street Address" },
    { key: "apartment", label: "Apartment / Unit" },
    { key: "city", label: "City" },
    { key: "state", label: "State" },
    { key: "zipCode", label: "ZIP Code" },
    { key: "country", label: "Country" },
    { key: "emailMarketing", label: "Email Marketing Consent" },
    { key: "smsMarketing", label: "SMS Marketing Consent" }
];

const FIELD_ALIASES = {
    firstName: ["firstname", "first", "fname", "givenname"],
    lastName: ["lastname", "last", "lname", "surname", "familyname"],
    displayName: ["name", "fullname", "contactname", "clientname", "displayname"],
    organizationName: ["company", "companyname", "organization", "organizationname", "business"],
    email: ["email", "emailaddress", "primaryemail", "contactemail"],
    phone: ["phone", "phonenumber", "telephone", "mobile", "mobilephone", "cell", "cellphone"],
    alternatePhone: ["alternatephone", "otherphone", "secondaryphone", "homephone", "workphone"],
    role: ["role", "contacttype", "type"],
    relationshipStatus: ["relationshipstatus", "clientstatus", "contactstatus"],
    source: ["source", "leadsource", "originalsource", "importsource"],
    sourceDetails: ["sourcedetails", "notes", "comments", "description"],
    address: ["address", "streetaddress", "mailingaddress", "propertyaddress"],
    apartment: ["apartment", "unit", "apt", "suite"],
    city: ["city", "town"],
    state: ["state", "province"],
    zipCode: ["zip", "zipcode", "postalcode", "postcode"],
    country: ["country"],
    emailMarketing: ["emailmarketing", "emailconsent", "emailpermission"],
    smsMarketing: ["smsmarketing", "smsconsent", "smspermission"]
};

function normalizeHeader(value) {
    return String(value || "")
        .replace(/^\uFEFF/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function parseCSV(text) {
    const rows = [];
    let row = [];
    let value = "";
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
        const char = text[i];
        const next = text[i + 1];

        if (char === '"' && quoted && next === '"') {
            value += '"';
            i += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === "," && !quoted) {
            row.push(value.trim());
            value = "";
        } else if ((char === "\n" || char === "\r") && !quoted) {
            if (char === "\r" && next === "\n") i += 1;

            row.push(value.trim());

            if (row.some((cell) => cell !== "")) {
                rows.push(row);
            }

            row = [];
            value = "";
        } else {
            value += char;
        }
    }

    row.push(value.trim());

    if (row.some((cell) => cell !== "")) {
        rows.push(row);
    }

    if (rows.length < 2) {
        throw new Error("The CSV must contain a header and at least one contact.");
    }

    const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").trim());

    if (headers.some((header) => !header)) {
        throw new Error("Every CSV column must have a header.");
    }

    return rows.slice(1).map((cells) => {
        const contact = {};

        headers.forEach((header, index) => {
            contact[header] = cells[index] || "";
        });

        return contact;
    });
}

function autoMapHeaders(headers) {
    const mapping = {};

    for (const field of FIELDS) {
        const aliases = FIELD_ALIASES[field.key] || [];

        const matchedHeader = headers.find((header) => {
            const normalized = normalizeHeader(header);

            return aliases.includes(normalized) ||
                normalized === normalizeHeader(field.key);
        });

        if (matchedHeader) {
            mapping[field.key] = matchedHeader;
        }
    }

    return mapping;
}

function CRMImport() {
    const navigate = useNavigate();

    const [audience, setAudience] = useState("Rental Leads");
    const [file, setFile] = useState(null);
    const [rows, setRows] = useState([]);
    const [mapping, setMapping] = useState({});
    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [importing, setImporting] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);

    const headers = useMemo(
        () => rows.length ? Object.keys(rows[0]) : [],
        [rows]
    );

    const token = sessionStorage.getItem("qb_admin_token");

    const handleFile = async (event) => {
        const selectedFile = event.target.files?.[0];

        setError("");
        setPreview(null);
        setResult(null);
        setRows([]);
        setMapping({});
        setFile(null);

        if (!selectedFile) return;

        if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
            setError("Please upload a CSV file.");
            return;
        }

        try {
            const text = await selectedFile.text();
            const parsed = parseCSV(text);

            if (parsed.length > 2000) {
                throw new Error("Imports are limited to 2,000 rows at a time.");
            }

            const parsedHeaders = Object.keys(parsed[0] || {});

            setFile(selectedFile);
            setRows(parsed);
            setMapping(autoMapHeaders(parsedHeaders));
        } catch (err) {
            setError(err.message || "Unable to read this CSV file.");
        }
    };

    const updateMapping = (field, header) => {
        setMapping((current) => {
            const next = { ...current };

            if (header) {
                next[field] = header;
            } else {
                delete next[field];
            }

            return next;
        });

        setPreview(null);
        setResult(null);
    };

    const requestImport = async (endpoint) => {
        if (!token) {
            throw new Error(
                "Your login session could not be found. Please log out and sign in again."
            );
        }

        const response = await fetch(`${API_URL}/api/contacts/${endpoint}`, {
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
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.message || `Request failed (${response.status}).`);
        }

        return data;
    };

    const previewImport = async () => {
        if (!rows.length) {
            setError("Upload a CSV file first.");
            return;
        }

        if (!mapping.email && !mapping.phone && !mapping.alternatePhone &&
            !mapping.displayName && !mapping.firstName &&
            !mapping.lastName && !mapping.organizationName) {
            setError("Map at least a name, organization, email, or phone column.");
            return;
        }

        setLoading(true);
        setError("");
        setPreview(null);
        setResult(null);

        try {
            const data = await requestImport("import/preview");
            setPreview(data);
        } catch (err) {
            setError(err.message || "Unable to check for duplicates.");
        } finally {
            setLoading(false);
        }
    };

    const runImport = async () => {
        if (!preview) {
            setError("Check for duplicates before importing.");
            return;
        }

        if (preview.counts?.conflicts > 0) {
            setError("Resolve the email and phone conflicts before importing.");
            return;
        }

        const counts = preview.counts || {};

        const confirmed = window.confirm(
            `Import ${counts.new || 0} new contacts and add ${counts.existing || 0} existing contacts to ${audience}? Duplicate rows and contacts already in this audience will be skipped.`
        );

        if (!confirmed) return;

        setImporting(true);
        setError("");

        try {
            const data = await requestImport("import");
            setResult(data);
        } catch (err) {
            setError(err.message || "Unable to import contacts.");
        } finally {
            setImporting(false);
        }
    };

    const resetImport = () => {
        setFile(null);
        setRows([]);
        setMapping({});
        setPreview(null);
        setResult(null);
        setError("");
        setAudience("Rental Leads");

        const input = document.getElementById("crm-import-file");
        if (input) input.value = "";
    };

    return (
        <main className="crm-import-page">
            <div className="crm-import-heading">
                <button
                    type="button"
                    className="crm-import-back"
                    onClick={() => navigate("/crm")}
                >
                    <ArrowLeft size={17} />
                    Back to Contacts
                </button>

                <div>
                    <p className="crm-import-eyebrow">CONTACT MANAGEMENT</p>
                    <h1>Mass Import</h1>
                    <p>Upload, organize, and import your contact databases.</p>
                </div>
            </div>

            <section className="crm-import-card">
                <div className="crm-import-section-heading">
                    <FileSpreadsheet size={21} />
                    <div>
                        <h2>Choose an Audience</h2>
                        <p>Each import is assigned to one separate audience.</p>
                    </div>
                </div>

                <select
                    value={audience}
                    onChange={(event) => {
                        setAudience(event.target.value);
                        setPreview(null);
                        setResult(null);
                    }}
                    className="crm-import-select"
                    disabled={importing}
                >
                    {AUDIENCES.map((item) => (
                        <option key={item} value={item}>{item}</option>
                    ))}
                </select>

                <div className="crm-import-audience-list">
                    {AUDIENCES.map((item) => (
                        <span
                            key={item}
                            className={item === audience ? "selected" : ""}
                        >
                            {item}
                        </span>
                    ))}
                </div>
            </section>

            <section className="crm-import-card">
                <div className="crm-import-section-heading">
                    <Upload size={21} />
                    <div>
                        <h2>Upload CSV</h2>
                        <p>Select a CSV export from your contacts or database.</p>
                    </div>
                </div>

                <label className="crm-import-upload" htmlFor="crm-import-file">
                    <Upload size={27} />
                    <strong>{file ? file.name : "Choose a CSV file"}</strong>
                    <span>
                        {file
                            ? `${rows.length.toLocaleString()} records detected`
                            : "Click to browse your computer"}
                    </span>
                </label>

                <input
                    id="crm-import-file"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFile}
                    hidden
                />

                {rows.length > 0 && (
                    <div className="crm-import-file-info">
                        <FileSpreadsheet size={17} />
                        <span>{file?.name}</span>
                        <strong>{rows.length.toLocaleString()} rows</strong>
                    </div>
                )}
            </section>

            {rows.length > 0 && (
                <section className="crm-import-card">
                    <div className="crm-import-section-heading">
                        <Users size={21} />
                        <div>
                            <h2>Map CSV Columns</h2>
                            <p>We automatically matched common headers. Review the fields before checking duplicates.</p>
                        </div>
                    </div>

                    <div className="crm-import-mapping-grid">
                        {FIELDS.map((field) => (
                            <label key={field.key} className="crm-import-map-field">
                                <span>{field.label}</span>
                                <select
                                    value={mapping[field.key] || ""}
                                    onChange={(event) =>
                                        updateMapping(field.key, event.target.value)
                                    }
                                    disabled={importing}
                                >
                                    <option value="">Not mapped</option>
                                    {headers.map((header) => (
                                        <option key={header} value={header}>
                                            {header}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        ))}
                    </div>

                    <p className="crm-import-muted">
                        Unmapped fields will keep their default values. Marketing permissions that are not supplied remain unknown.
                    </p>

                    <div className="crm-import-table-wrap">
                        <table className="crm-import-table">
                            <thead>
                                <tr>
                                    {headers.slice(0, 6).map((header) => (
                                        <th key={header}>{header}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.slice(0, 8).map((row, index) => (
                                    <tr key={index}>
                                        {headers.slice(0, 6).map((header) => (
                                            <td key={header}>{row[header] || "—"}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <p className="crm-import-muted">
                        Showing up to 8 of {rows.length.toLocaleString()} records.
                    </p>

                    <button
                        type="button"
                        className="crm-import-primary"
                        onClick={previewImport}
                        disabled={loading || importing}
                    >
                        {loading ? (
                            <>
                                <RefreshCw size={16} className="crm-import-spin" />
                                Checking Database...
                            </>
                        ) : "Check for Duplicates"}
                    </button>
                </section>
            )}

            {preview && (
                <section className="crm-import-card">
                    <div className="crm-import-section-heading">
                        <CheckCircle size={21} />
                        <div>
                            <h2>Duplicate Check Results</h2>
                            <p>{preview.message}</p>
                        </div>
                    </div>

                    <div className="crm-import-stats">
                        <div><span>Total</span><strong>{preview.counts?.total ?? 0}</strong></div>
                        <div><span>New</span><strong>{preview.counts?.new ?? 0}</strong></div>
                        <div><span>Existing</span><strong>{preview.counts?.existing ?? 0}</strong></div>
                        <div><span>Already in Audience</span><strong>{preview.counts?.alreadyInAudience ?? 0}</strong></div>
                        <div><span>Duplicate Rows</span><strong>{preview.counts?.duplicateRows ?? 0}</strong></div>
                        <div><span>Conflicts</span><strong>{preview.counts?.conflicts ?? 0}</strong></div>
                        <div><span>Skipped</span><strong>{preview.counts?.skipped ?? 0}</strong></div>
                    </div>

                    <div className="crm-import-review-list">
                        {(preview.preview || []).map((item, index) => (
                            <div key={`${item.existingContactId || item.email || item.phone || item.displayName}-${index}`}>
                                <div>
                                    <strong>{item.displayName || "Unnamed contact"}</strong>
                                    <span>{item.email || item.phone || item.alternatePhone || item.existingName || "No contact details"}</span>
                                    {item.message && <small>{item.message}</small>}
                                </div>

                                <span className={`crm-import-status ${item.result}`}>
                                    {String(item.result || "").replaceAll("_", " ")}
                                </span>
                            </div>
                        ))}
                    </div>

                    <p className="crm-import-muted">
                        The review displays up to 100 records. All uploaded records are included in the import operation.
                    </p>

                    <button
                        type="button"
                        className="crm-import-primary"
                        onClick={runImport}
                        disabled={
                            importing ||
                            loading ||
                            (preview.counts?.conflicts || 0) > 0
                        }
                    >
                        {importing
                            ? "Importing Contacts..."
                            : `Import ${preview.counts?.new || 0} New Contacts`}
                    </button>

                    {(preview.counts?.conflicts || 0) > 0 && (
                        <p className="crm-import-warning">
                            Resolve the email/phone conflicts before importing.
                        </p>
                    )}
                </section>
            )}

            {result && (
                <section className="crm-import-card crm-import-success">
                    <CheckCircle size={25} />
                    <h2>Import Complete</h2>
                    <p>{result.message}</p>

                    <div className="crm-import-stats">
                        <div><span>Created</span><strong>{result.created ?? 0}</strong></div>
                        <div><span>Updated</span><strong>{result.updated ?? 0}</strong></div>
                        <div><span>Skipped</span><strong>{result.skipped ?? 0}</strong></div>
                        <div><span>Failed</span><strong>{result.failed ?? 0}</strong></div>
                    </div>

                    <button
                        type="button"
                        className="crm-import-primary"
                        onClick={() => navigate("/crm")}
                    >
                        Return to Contacts
                    </button>

                    <button
                        type="button"
                        className="crm-import-secondary"
                        onClick={resetImport}
                    >
                        Import Another File
                    </button>
                </section>
            )}

            {error && (
                <div className="crm-import-error">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}
        </main>
    );
}

export default CRMImport;
