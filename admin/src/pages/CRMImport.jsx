import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, FileSpreadsheet, Upload, X } from "lucide-react";
import "./CRMImport.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(/\/$/, "");

const AUDIENCES = ["Rental Leads", "Agent Database", "Landlords", "Expired"];

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);

  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim().replace(/^\uFEFF/, ""));
  return rows.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] || "").trim()]))
  );
}

const valueFor = (row, candidates) => {
  const keys = Object.keys(row);
  const match = keys.find((key) => candidates.includes(key.toLowerCase().replace(/[^a-z0-9]/g, "")));
  return match ? row[match] : "";
};

const inferAudience = (filename) => {
  const name = filename.toLowerCase();
  if (name.includes("expired")) return "Expired";
  if (name.includes("landlord")) return "Landlords";
  if (name.includes("export") || name.includes("agent")) return "Agent Database";
  return "Rental Leads";
};

function normalizeRow(row, audience, filename) {
  const name = valueFor(row, ["name", "ownername", "landlordmanagement", "contactname", "fullname"]);
  const email = valueFor(row, ["email", "e-mail", "emailaddress"]);
  const phone = valueFor(row, ["phone", "phonenumber", "phone#", "mobile", "telephone"]);
  const address = valueFor(row, ["currentaddress", "owneraddress", "address"]);
  const notes = valueFor(row, ["notes", "clientrequirements", "socialmedia", "expiredstreeteasylisting"]);
  let role = "renter";
  let relationshipStatus = "lead";

  if (audience === "Landlords") {
    role = "landlord";
    relationshipStatus = "professional_contact";
  } else if (audience === "Expired") {
    role = "seller";
    relationshipStatus = "lead";
  } else if (audience === "Agent Database") {
    role = "broker";
    relationshipStatus = "professional_contact";
  } else if (filename.toLowerCase().includes("past rental")) {
    relationshipStatus = "past_client";
  }

  return {
    name,
    email,
    phone,
    role,
    roles: [role],
    relationshipStatus,
    audience,
    importSource: filename,
    sourceDetails: `Original CSV columns: ${Object.entries(row).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(" | ")}`,
    notes,
    address: { street: address }
  };
}

export default function CRMImport({ onClose, onImported }) {
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const totalRows = useMemo(() => files.reduce((sum, file) => sum + file.records.length, 0), [files]);
  const preview = useMemo(() => files.flatMap((file) => file.records.slice(0, 3).map((row) => ({ ...row, __file: file.name, __audience: file.audience }))).slice(0, 8), [files]);

  const addFiles = async (selected) => {
    setError("");
    setResult(null);
    const parsed = [];
    for (const file of Array.from(selected || [])) {
      if (!file.name.toLowerCase().endsWith(".csv")) {
        setError(`${file.name}: please upload a CSV file.`);
        continue;
      }
      const records = parseCSV(await file.text());
      parsed.push({ name: file.name, audience: inferAudience(file.name), records });
    }
    setFiles((current) => [...current, ...parsed]);
  };

  const updateAudience = (index, audience) => {
    setFiles((current) => current.map((file, i) => i === index ? { ...file, audience } : file));
  };

  const removeFile = (index) => setFiles((current) => current.filter((_, i) => i !== index));

  const handleImport = async () => {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const token = sessionStorage.getItem("qb_admin_token");
      const records = files.flatMap((file) => file.records.map((row) => normalizeRow(row, file.audience, file.name)));
      if (!records.length) throw new Error("There are no contact rows to import.");

      const response = await fetch(`${API_URL}/api/contacts/import`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ records })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Import failed.");
      setResult(data);
      onImported?.(data);
    } catch (err) {
      setError(err.message || "Unable to import contacts.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="crm-import-page">
      <div className="crm-import-header">
        <div>
          <button className="crm-import-back" type="button" onClick={onClose}><ArrowLeft size={16} /> Back to Contacts</button>
          <p className="crm-import-eyebrow">QB REALTY GROUP · CRM</p>
          <h1>Import Contacts</h1>
          <p>Upload CSV files, assign each source to an audience, review the preview, and import in bulk.</p>
        </div>
      </div>

      <div className="crm-import-upload">
        <FileSpreadsheet size={28} />
        <h2>Upload your CSV files</h2>
        <p>Choose one or multiple CSV files. Audience is suggested from the filename and can be changed before importing.</p>
        <label className="crm-import-select">
          <Upload size={17} /> Choose CSV files
          <input type="file" accept=".csv,text/csv" multiple onChange={(event) => addFiles(event.target.files)} />
        </label>
      </div>

      {files.length > 0 && (
        <div className="crm-import-card">
          <div className="crm-import-card-heading">
            <div><h2>Files ready to import</h2><p>{files.length} files · {totalRows.toLocaleString()} rows detected</p></div>
          </div>
          {files.map((file, index) => (
            <div className="crm-import-file" key={`${file.name}-${index}`}>
              <div className="crm-import-file-name"><FileSpreadsheet size={18} /><div><strong>{file.name}</strong><span>{file.records.length.toLocaleString()} records</span></div></div>
              <select value={file.audience} onChange={(event) => updateAudience(index, event.target.value)}>
                {AUDIENCES.map((audience) => <option key={audience} value={audience}>{audience}</option>)}
              </select>
              <button type="button" className="crm-import-remove" onClick={() => removeFile(index)} aria-label={`Remove ${file.name}`}><X size={17} /></button>
            </div>
          ))}
          <div className="crm-import-note">Marketing permissions default to <strong>Unknown</strong>. No email or SMS marketing consent is assumed from an uploaded contact list.</div>
        </div>
      )}

      {preview.length > 0 && (
        <div className="crm-import-card">
          <h2>Preview</h2>
          <p className="crm-import-subtitle">Showing up to 8 sample rows. Original columns and notes are retained in the import source details.</p>
          <div className="crm-import-table-wrap">
            <table className="crm-import-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Audience</th><th>Source file</th></tr></thead>
              <tbody>{preview.map((row, i) => <tr key={`${row.__file}-${i}`}><td>{row.Name || row["Owner Name"] || row["Landlord Management"] || row.name || "—"}</td><td>{row.Email || row.Email || row["E-mail"] || row["E-mail"] || "—"}</td><td>{row["Phone number"] || row["Phone #"] || row.Phone || "—"}</td><td>{row.__audience}</td><td>{row.__file}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}

      {error && <div className="crm-import-error">{error}</div>}
      {result && (
        <div className="crm-import-result">
          <CheckCircle2 size={21} />
          <div><strong>Import complete</strong><p>{result.summary.imported} imported · {result.summary.duplicates} duplicates skipped · {result.summary.rejected} rows need review</p></div>
        </div>
      )}
      {result?.rejected?.length > 0 && <details className="crm-import-details"><summary>View rejected rows</summary>{result.rejected.slice(0, 30).map((item) => <p key={item.row}>Row {item.row}: {item.reason}</p>)}</details>}
      {result?.duplicates?.length > 0 && <details className="crm-import-details"><summary>View duplicates skipped</summary>{result.duplicates.slice(0, 30).map((item) => <p key={`${item.row}-${item.name}`}>Row {item.row}: {item.name} (matched by {item.matchedBy})</p>)}</details>}

      <div className="crm-import-actions">
        <button type="button" className="crm-import-cancel" onClick={onClose}>Cancel</button>
        <button type="button" className="crm-import-submit" onClick={handleImport} disabled={!files.length || !totalRows || busy || Boolean(result)}>
          {busy ? "Importing..." : result ? "Imported" : `Import ${totalRows.toLocaleString()} contacts`}
        </button>
      </div>
    </section>
  );
}
