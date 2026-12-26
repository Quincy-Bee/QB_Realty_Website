
import { useCallback, useEffect, useState } from "react";
import {
  Search, Upload, Plus, RefreshCw, Mail, Phone, MapPin,
  ChevronLeft, ChevronRight, X, Pencil, Archive, Users,
  Building2, FileSpreadsheet, CheckCircle2, AlertCircle,
  Save, ExternalLink
} from "lucide-react";
import "./Reachout.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

const STATUSES = [
  "New",
  "Not Contacted",
  "Contacted",
  "Relationship Building",
  "Active Relationship",
  "Do Not Contact"
];

const BOROUGHS = [
  "Manhattan",
  "Brooklyn",
  "Queens",
  "The Bronx",
  "Staten Island"
];

const LICENSE_TYPES = [
  "REAL ESTATE SALESPERSON",
  "ASSOCIATE BROKER",
  "INDIVIDUAL BROKER"
];

const EMPTY_FORM = {
  firstName: "",
  lastName: "",
  licenseHolderName: "",
  brokerage: "",
  email: "",
  phone: "",
  licenseNumber: "",
  licenseType: "REAL ESTATE SALESPERSON",
  borough: "Manhattan",
  city: "",
  state: "NY",
  zip: "",
  businessAddress1: "",
  businessAddress2: "",
  status: "New",
  nextFollowUpAt: "",
  notes: ""
};

function getToken() {
  return sessionStorage.getItem("qb_admin_token");
}

async function apiRequest(path, options = {}) {
  const token = getToken();

  if (!token) {
    throw new Error("Your session has expired. Please log in again.");
  }

  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : options.body ? {
        "Content-Type": "application/json"
      } : {}),
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function dateInputValue(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
}

function displayName(agent) {
  return agent?.licenseHolderName ||
    [agent?.firstName, agent?.lastName].filter(Boolean).join(" ") ||
    "Unnamed Agent";
}

function buildAgentPayload(form) {
  return {
    firstName: form.firstName || "",
    lastName: form.lastName || "",
    licenseHolderName: form.licenseHolderName || "",
    brokerage: form.brokerage || "",
    email: (form.email || "").trim().toLowerCase(),
    phone: form.phone || "",
    licenseNumber: form.licenseNumber || "",
    licenseType: form.licenseType || "",
    borough: form.borough || "",
    city: form.city || "",
    state: form.state || "",
    zip: form.zip || "",
    businessAddress1: form.businessAddress1 || "",
    businessAddress2: form.businessAddress2 || "",
    status: form.status || "New",
    nextFollowUpAt: form.nextFollowUpAt || null,
    notes: form.notes || ""
  };
}

function Reachout() {
  const [agents, setAgents] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    pages: 0,
    total: 0,
    limit: 25
  });

  const [search, setSearch] = useState("");
  const [brokerage, setBrokerage] = useState("");
  const [borough, setBorough] = useState("");
  const [licenseType, setLicenseType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedAgent, setSelectedAgent] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState(null);

  const loadAgents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
        archived: String(showArchived)
      });

      if (search.trim()) params.set("search", search.trim());
      if (brokerage.trim()) params.set("brokerage", brokerage.trim());
      if (borough) params.set("borough", borough);
      if (licenseType) params.set("licenseType", licenseType);
      if (status) params.set("status", status);

      const data = await apiRequest(
        `/api/reachout?${params.toString()}`
      );

      setAgents(data.records || []);

      setPagination(data.pagination || {
        page: 1,
        pages: 0,
        total: 0,
        limit: 25
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    search,
    brokerage,
    borough,
    licenseType,
    status,
    showArchived
  ]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  useEffect(() => {
    setPage(1);
  }, [search, brokerage, borough, licenseType, status, showArchived]);

  const openAgent = async (agent) => {
    setSelectedAgent(agent);
    setEditing(false);
    setError("");

    try {
      const data = await apiRequest(`/api/reachout/${agent._id}`);
      setSelectedAgent(data.record);
    } catch (err) {
      setError(err.message);
    }
  };

  const startEditing = (agent) => {
    setForm({
      firstName: agent.firstName || "",
      lastName: agent.lastName || "",
      licenseHolderName: agent.licenseHolderName || "",
      brokerage: agent.brokerage || "",
      email: agent.email || "",
      phone: agent.phone || "",
      licenseNumber: agent.licenseNumber || "",
      licenseType: agent.licenseType || "REAL ESTATE SALESPERSON",
      borough: agent.borough || "Manhattan",
      city: agent.city || "",
      state: agent.state || "NY",
      zip: agent.zip || "",
      businessAddress1: agent.businessAddress1 || "",
      businessAddress2: agent.businessAddress2 || "",
      status: agent.status || "New",
      nextFollowUpAt: dateInputValue(agent.nextFollowUpAt),
      notes: agent.notes || ""
    });

    setEditing(true);
    setError("");
  };

  const updateForm = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  const saveAgent = async (event) => {
    event.preventDefault();

    if (!showAdd && !selectedAgent?._id) {
      setError("No agent selected.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = buildAgentPayload(form);

      let data;

      if (showAdd) {
        data = await apiRequest("/api/reachout", {
          method: "POST",
          body: JSON.stringify(payload)
        });

        setShowAdd(false);
        setSelectedAgent(data.record);
        setSuccess("Agent added successfully.");
      } else {
        data = await apiRequest(
          `/api/reachout/${selectedAgent._id}`,
          {
            method: "PUT",
            body: JSON.stringify(payload)
          }
        );

        setSelectedAgent(data.record);
        setEditing(false);
        setSuccess("Agent profile updated successfully.");
      }

      await loadAgents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const archiveAgent = async (agent) => {
    if (!window.confirm(
      `${showArchived ? "Restore" : "Archive"} ${displayName(agent)}?`
    )) return;

    try {
      await apiRequest(
        `/api/reachout/${agent._id}/${showArchived ? "restore" : "archive"}`,
        { method: "PATCH" }
      );

      setSelectedAgent(null);
      setSuccess(showArchived ? "Agent restored." : "Agent archived.");

      await loadAgents();
    } catch (err) {
      setError(err.message);
    }
  };

  const previewImport = async () => {
    if (!csvFile) {
      setImportError("Choose a CSV file first.");
      return;
    }

    setImportLoading(true);
    setImportError("");
    setImportPreview(null);
    setImportResult(null);

    try {
      const body = new FormData();
      body.append("file", csvFile);

      const data = await apiRequest("/api/reachout/import/preview", {
        method: "POST",
        body
      });

      setImportPreview(data);
    } catch (err) {
      setImportError(err.message);
    } finally {
      setImportLoading(false);
    }
  };

  const runImport = async () => {
    if (!csvFile || !importPreview) return;

    if (!window.confirm(
      `Import ${importPreview.counts?.new || 0} new agents into Reachout?`
    )) return;

    setImportLoading(true);
    setImportError("");

    try {
      const body = new FormData();
      body.append("file", csvFile);

      const data = await apiRequest("/api/reachout/import", {
        method: "POST",
        body
      });

      setImportResult(data);
      setImportPreview(null);
      setCsvFile(null);

      await loadAgents();
    } catch (err) {
      setImportError(err.message);
    } finally {
      setImportLoading(false);
    }
  };

  const closeProfile = () => {
    setSelectedAgent(null);
    setEditing(false);
    setShowAdd(false);
    setError("");
  };

  const openAddForm = () => {
    setForm({ ...EMPTY_FORM });
    setShowAdd(true);
    setEditing(true);
    setSelectedAgent(null);
    setError("");
  };

  const clearFilters = () => {
    setSearch("");
    setBrokerage("");
    setBorough("");
    setLicenseType("");
    setStatus("");
    setPage(1);
  };

  const location = (agent) =>
    [agent?.city, agent?.state, agent?.zip]
      .filter(Boolean)
      .join(", ");

  return (
    <section className="reachout-page">
      <div className="reachout-heading">
        <div>
          <p className="reachout-eyebrow">QB REALTY WORKSPACE</p>
          <h1>Reachout</h1>
          <p className="reachout-subtitle">
            NYC real estate agent directory and relationship management.
          </p>
        </div>

        <div className="reachout-heading-actions">
          <button
            className="reachout-secondary-button"
            onClick={() => {
              setShowImport(true);
              setImportError("");
              setImportResult(null);
            }}
          >
            <Upload size={16} />
            Import Agents
          </button>

          <button
            className="reachout-primary-button"
            onClick={openAddForm}
          >
            <Plus size={16} />
            Add Agent
          </button>
        </div>
      </div>

      <div className="reachout-stats">
        <div className="reachout-stat-card">
          <div className="reachout-stat-icon">
            <Users size={19} />
          </div>
          <div>
            <span>Agents in directory</span>
            <strong>{pagination.total.toLocaleString("en-US")}</strong>
          </div>
        </div>

        <div className="reachout-stat-card">
          <div className="reachout-stat-icon">
            <Building2 size={19} />
          </div>
          <div>
            <span>Current borough filter</span>
            <strong>{borough || "All boroughs"}</strong>
          </div>
        </div>

        <div className="reachout-stat-card">
          <div className="reachout-stat-icon">
            <FileSpreadsheet size={19} />
          </div>
          <div>
            <span>Records per page</span>
            <strong>25</strong>
          </div>
        </div>
      </div>

      {success && (
        <div className="reachout-alert success">
          <CheckCircle2 size={17} />
          {success}
          <button onClick={() => setSuccess("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {error && !selectedAgent && (
        <div className="reachout-alert error">
          <AlertCircle size={17} />
          {error}
          <button onClick={() => setError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="reachout-toolbar">
        <div className="reachout-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search agents, brokerage, license number..."
          />
          {search && (
            <button onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </div>

        <button
          className={`reachout-archive-toggle ${showArchived ? "active" : ""}`}
          onClick={() => setShowArchived((value) => !value)}
        >
          <Archive size={15} />
          {showArchived ? "Viewing Archived" : "Archived"}
        </button>

        <button
          className="reachout-refresh"
          onClick={loadAgents}
          title="Refresh"
        >
          <RefreshCw size={16} />
        </button>
      </div>

      <div className="reachout-filters">
        <label>
          <span>Borough</span>
          <select
            value={borough}
            onChange={(event) => setBorough(event.target.value)}
          >
            <option value="">All boroughs</option>
            {BOROUGHS.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label>
          <span>Brokerage</span>
          <input
            value={brokerage}
            onChange={(event) => setBrokerage(event.target.value)}
            placeholder="Filter brokerage"
          />
        </label>

        <label>
          <span>License type</span>
          <select
            value={licenseType}
            onChange={(event) => setLicenseType(event.target.value)}
          >
            <option value="">All license types</option>
            {LICENSE_TYPES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <label>
          <span>Relationship status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {STATUSES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>

        <button
          className="reachout-clear-filters"
          onClick={clearFilters}
        >
          Clear filters
        </button>
      </div>

      <div className="reachout-table-card">
        <div className="reachout-table-heading">
          <div>
            <h2>Agent Directory</h2>
            <p>
              {pagination.total.toLocaleString("en-US")} matching records
            </p>
          </div>

          <span className="reachout-page-count">
            Page {pagination.page} of {Math.max(1, pagination.pages)}
          </span>
        </div>

        <div className="reachout-table-scroll">
          <table className="reachout-table">
            <thead>
              <tr>
                <th>Agent</th>
                <th>Brokerage</th>
                <th>Location</th>
                <th>License</th>
                <th>Status</th>
                <th>Contact</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="reachout-table-message">
                    <span className="reachout-spinner" />
                    Loading agent directory...
                  </td>
                </tr>
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan="7" className="reachout-table-message">
                    No agents found. Try changing your filters or import the directory.
                  </td>
                </tr>
              ) : agents.map((agent) => (
                <tr key={agent._id}>
                  <td>
                    <button
                      className="reachout-agent-name"
                      onClick={() => openAgent(agent)}
                    >
                      {displayName(agent)}
                    </button>
                    <span className="reachout-license-sub">
                      {agent.licenseType || "License type unavailable"}
                    </span>
                  </td>

                  <td className="reachout-brokerage">
                    {agent.brokerage || "—"}
                  </td>

                  <td>
                    <span className="reachout-location">
                      <MapPin size={13} />
                      {agent.borough || location(agent) || "—"}
                    </span>
                    <small>{location(agent)}</small>
                  </td>

                  <td>
                    <span className="reachout-license-number">
                      {agent.licenseNumber || "—"}
                    </span>
                  </td>

                  <td>
                    <span className={`reachout-status status-${agent.status?.toLowerCase().replaceAll(" ", "-")}`}>
                      {agent.status || "New"}
                    </span>
                  </td>

                  <td>
                    <div className="reachout-contact-actions">
                      {agent.email ? (
                        <a
                          href={`mailto:${agent.email}`}
                          title={`Email ${agent.email}`}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Mail size={15} />
                        </a>
                      ) : (
                        <span title="No email provided">
                          <Mail size={15} />
                        </span>
                      )}

                      {agent.phone ? (
                        <a href={`tel:${agent.phone}`} title={agent.phone}>
                          <Phone size={15} />
                        </a>
                      ) : (
                        <span title="No phone provided">
                          <Phone size={15} />
                        </span>
                      )}
                    </div>
                  </td>

                  <td>
                    <button
                      className="reachout-view-button"
                      onClick={() => openAgent(agent)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="reachout-pagination">
          <span>
            Showing {agents.length ? ((page - 1) * 25) + 1 : 0}–
            {(page - 1) * 25 + agents.length} of{" "}
            {pagination.total.toLocaleString("en-US")}
          </span>

          <div>
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              <ChevronLeft size={17} />
              Previous
            </button>

            <button
              disabled={page >= pagination.pages || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>

      {(selectedAgent || showAdd) && (
        <div
          className="reachout-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProfile();
          }}
        >
          <div className="reachout-profile-modal">
            <div className="reachout-modal-top">
              <div>
                <p className="reachout-eyebrow">
                  {showAdd ? "NEW DIRECTORY ENTRY" : "AGENT PROFILE"}
                </p>

                <h2>
                  {showAdd ? "Add Agent" : displayName(selectedAgent)}
                </h2>

                {!showAdd && (
                  <p>
                    {selectedAgent.brokerage || "Brokerage not provided"}
                  </p>
                )}
              </div>

              <button
                className="reachout-icon-button"
                onClick={closeProfile}
              >
                <X size={20} />
              </button>
            </div>

            {error && (
              <div className="reachout-alert error">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            {editing ? (
              <form className="reachout-form" onSubmit={saveAgent}>
                <div className="reachout-form-section">
                  <h3>Agent Information</h3>

                  <div className="reachout-form-grid">
                    <label>
                      First name
                      <input
                        name="firstName"
                        value={form.firstName}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      Last name
                      <input
                        name="lastName"
                        value={form.lastName}
                        onChange={updateForm}
                      />
                    </label>

                    <label className="wide">
                      Full license holder name
                      <input
                        name="licenseHolderName"
                        value={form.licenseHolderName}
                        onChange={updateForm}
                      />
                    </label>

                    <label className="wide">
                      Brokerage
                      <input
                        name="brokerage"
                        value={form.brokerage}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      Email
                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      Phone
                      <input
                        name="phone"
                        value={form.phone}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      License number
                      <input
                        name="licenseNumber"
                        value={form.licenseNumber}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      License type
                      <select
                        name="licenseType"
                        value={form.licenseType}
                        onChange={updateForm}
                      >
                        {LICENSE_TYPES.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                <div className="reachout-form-section">
                  <h3>Office Location</h3>

                  <div className="reachout-form-grid">
                    <label>
                      Borough
                      <select
                        name="borough"
                        value={form.borough}
                        onChange={updateForm}
                      >
                        {BOROUGHS.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      City
                      <input
                        name="city"
                        value={form.city}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      State
                      <input
                        name="state"
                        value={form.state}
                        onChange={updateForm}
                      />
                    </label>

                    <label>
                      ZIP code
                      <input
                        name="zip"
                        value={form.zip}
                        onChange={updateForm}
                      />
                    </label>

                    <label className="wide">
                      Street address
                      <input
                        name="businessAddress1"
                        value={form.businessAddress1}
                        onChange={updateForm}
                      />
                    </label>

                    <label className="wide">
                      Suite / additional address
                      <input
                        name="businessAddress2"
                        value={form.businessAddress2}
                        onChange={updateForm}
                      />
                    </label>
                  </div>
                </div>

                <div className="reachout-form-section">
                  <h3>Relationship Management</h3>

                  <div className="reachout-form-grid">
                    <label>
                      Relationship status
                      <select
                        name="status"
                        value={form.status}
                        onChange={updateForm}
                      >
                        {STATUSES.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Next follow-up
                      <input
                        type="date"
                        name="nextFollowUpAt"
                        value={form.nextFollowUpAt}
                        onChange={updateForm}
                      />
                    </label>

                    <label className="wide">
                      Notes
                      <textarea
                        rows="4"
                        name="notes"
                        value={form.notes}
                        onChange={updateForm}
                        placeholder="Record conversations, introductions, and relationship details..."
                      />
                    </label>
                  </div>
                </div>

                <div className="reachout-modal-actions">
                  <button
                    type="button"
                    className="reachout-secondary-button"
                    onClick={() => {
                      if (showAdd) closeProfile();
                      else setEditing(false);
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="reachout-primary-button"
                    disabled={saving}
                  >
                    <Save size={15} />
                    {saving ? "Saving..." : "Save Agent"}
                  </button>
                </div>
              </form>
            ) : selectedAgent && (
              <>
                <div className="reachout-profile-actions">
                  {selectedAgent.email ? (
                    <a
                      className="reachout-primary-button"
                      href={`mailto:${selectedAgent.email}`}
                    >
                      <Mail size={15} />
                      Email Agent
                    </a>
                  ) : (
                    <button
                      className="reachout-secondary-button"
                      disabled
                    >
                      <Mail size={15} />
                      No email available
                    </button>
                  )}

                  {selectedAgent.phone && (
                    <a
                      className="reachout-secondary-button"
                      href={`tel:${selectedAgent.phone}`}
                    >
                      <Phone size={15} />
                      Call
                    </a>
                  )}

                  <button
                    className="reachout-secondary-button"
                    onClick={() => startEditing(selectedAgent)}
                  >
                    <Pencil size={15} />
                    Edit Profile
                  </button>

                  <button
                    className="reachout-secondary-button"
                    onClick={() => archiveAgent(selectedAgent)}
                  >
                    <Archive size={15} />
                    {showArchived ? "Restore" : "Archive"}
                  </button>
                </div>

                <div className="reachout-profile-grid">
                  <section>
                    <h3>Contact Information</h3>

                    <div className="reachout-detail">
                      <span>Email</span>
                      {selectedAgent.email ? (
                        <a href={`mailto:${selectedAgent.email}`}>
                          {selectedAgent.email}
                          <ExternalLink size={12} />
                        </a>
                      ) : (
                        <strong>Not provided</strong>
                      )}
                    </div>

                    <div className="reachout-detail">
                      <span>Phone</span>
                      <strong>{selectedAgent.phone || "Not provided"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>Brokerage</span>
                      <strong>{selectedAgent.brokerage || "—"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>Office address</span>
                      <strong>
                        {[
                          selectedAgent.businessAddress1,
                          selectedAgent.businessAddress2,
                          location(selectedAgent)
                        ].filter(Boolean).join(", ") || "—"}
                      </strong>
                    </div>
                  </section>

                  <section>
                    <h3>License Information</h3>

                    <div className="reachout-detail">
                      <span>License number</span>
                      <strong>{selectedAgent.licenseNumber || "—"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>License type</span>
                      <strong>{selectedAgent.licenseType || "—"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>Borough</span>
                      <strong>{selectedAgent.borough || "—"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>Relationship status</span>
                      <strong>{selectedAgent.status || "New"}</strong>
                    </div>

                    <div className="reachout-detail">
                      <span>Next follow-up</span>
                      <strong>{formatDate(selectedAgent.nextFollowUpAt)}</strong>
                    </div>
                  </section>
                </div>

                <section className="reachout-notes-section">
                  <h3>Relationship Notes</h3>
                  <p>
                    {selectedAgent.notes || "No notes have been added."}
                  </p>
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {showImport && (
        <div
          className="reachout-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !importLoading
            ) {
              setShowImport(false);
            }
          }}
        >
          <div className="reachout-import-modal">
            <div className="reachout-modal-top">
              <div>
                <p className="reachout-eyebrow">DIRECTORY MANAGEMENT</p>
                <h2>Import Agent Directory</h2>
                <p>Upload your prepared NYC agent CSV file.</p>
              </div>

              <button
                className="reachout-icon-button"
                onClick={() => setShowImport(false)}
                disabled={importLoading}
              >
                <X size={20} />
              </button>
            </div>

            <div className="reachout-upload-area">
              <FileSpreadsheet size={30} />
              <strong>Select your cleaned NYC agents CSV</strong>
              <span>CSV format · Maximum file size 15 MB</span>

              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  setCsvFile(event.target.files?.[0] || null);
                  setImportPreview(null);
                  setImportResult(null);
                  setImportError("");
                }}
              />

              {csvFile && (
                <p className="reachout-selected-file">{csvFile.name}</p>
              )}
            </div>

            {importError && (
              <div className="reachout-alert error">
                <AlertCircle size={16} />
                {importError}
              </div>
            )}

            {importPreview && (
              <div className="reachout-import-preview">
                <h3>Import Preview</h3>

                <div className="reachout-import-counts">
                  <div>
                    <strong>{importPreview.counts?.total ?? 0}</strong>
                    <span>Total rows</span>
                  </div>
                  <div>
                    <strong>{importPreview.counts?.new ?? 0}</strong>
                    <span>New agents</span>
                  </div>
                  <div>
                    <strong>{importPreview.counts?.existing ?? 0}</strong>
                    <span>Already in directory</span>
                  </div>
                  <div>
                    <strong>{importPreview.counts?.invalid ?? 0}</strong>
                    <span>Invalid rows</span>
                  </div>
                  <div>
                    <strong>{importPreview.counts?.duplicateRows ?? 0}</strong>
                    <span>File duplicates</span>
                  </div>
                </div>

                <p className="reachout-preview-note">
                  Preview only. No records have been imported yet.
                </p>

                {importPreview.preview?.length > 0 && (
                  <div className="reachout-preview-list">
                    {importPreview.preview.slice(0, 5).map((agent, index) => (
                      <div key={`${agent.licenseNumber}-${index}`}>
                        <strong>{displayName(agent)}</strong>
                        <span>
                          {agent.brokerage || "Brokerage not provided"} · {agent.borough}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {importResult && (
              <div className="reachout-import-result">
                <CheckCircle2 size={20} />
                <div>
                  <strong>Import completed</strong>
                  <p>
                    {importResult.created} created ·{" "}
                    {importResult.existing} already existed ·{" "}
                    {importResult.invalid} invalid rows
                  </p>
                </div>
              </div>
            )}

            <div className="reachout-modal-actions">
              <button
                className="reachout-secondary-button"
                onClick={() => setShowImport(false)}
                disabled={importLoading}
              >
                Close
              </button>

              <button
                className="reachout-secondary-button"
                onClick={previewImport}
                disabled={!csvFile || importLoading}
              >
                {importLoading && !importPreview ? "Checking..." : "Preview CSV"}
              </button>

              <button
                className="reachout-primary-button"
                onClick={runImport}
                disabled={
                  !importPreview ||
                  importLoading ||
                  !importPreview.counts?.new
                }
              >
                {importLoading ? "Importing..." : "Import New Agents"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default Reachout;
