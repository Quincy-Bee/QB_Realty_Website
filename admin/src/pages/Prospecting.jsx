
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  Archive,
  Pencil,
  X,
  Phone,
  Mail,
  MapPin,
  CalendarDays
} from "lucide-react";

import "./Prospecting.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

const STATUSES = [
  "New Lead",
  "Not Contacted",
  "Contacted",
  "Interested",
  "Follow-up Required",
  "Not Interested",
  "Listed",
  "Do Not Contact"
];

const emptyForm = {
  ownerName: "",
  email: "",
  phone: "",
  property: {
    street: "",
    apartment: "",
    city: "Brooklyn",
    state: "NY",
    zipCode: "",
    propertyType: "Apartment"
  },
  status: "New Lead",
  source: "",
  lastCalledAt: "",
  lastEmailedAt: "",
  nextFollowUpAt: "",
  notes: ""
};

function Prospecting() {
  const [prospects, setProspects] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pages: 0
  });

  const token = sessionStorage.getItem("qb_admin_token");

  const fetchProspects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "100",
        isArchived: String(showArchived)
      });

      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);

      const response = await fetch(
        `${API_URL}/api/prospects?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load prospects.");
      }

      setProspects(data.prospects || []);
      setPagination(data.pagination || {
        total: 0,
        page: 1,
        pages: 0
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showArchived, token]);

  useEffect(() => {
    const timer = setTimeout(fetchProspects, 250);
    return () => clearTimeout(timer);
  }, [fetchProspects]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  };

  const updateProperty = (field, value) => {
    setForm((current) => ({
      ...current,
      property: {
        ...current.property,
        [field]: value
      }
    }));
  };

  const openNewForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (prospect) => {
    setEditingId(prospect._id);

    setForm({
      ownerName: prospect.ownerName || "",
      email: prospect.email || "",
      phone: prospect.phone || "",
      property: {
        street: prospect.property?.street || "",
        apartment: prospect.property?.apartment || "",
        city: prospect.property?.city || "",
        state: prospect.property?.state || "NY",
        zipCode: prospect.property?.zipCode || "",
        propertyType: prospect.property?.propertyType || "Apartment"
      },
      status: prospect.status || "New Lead",
      source: prospect.source || "",
      lastCalledAt: prospect.lastCalledAt
        ? prospect.lastCalledAt.slice(0, 10)
        : "",
      lastEmailedAt: prospect.lastEmailedAt
        ? prospect.lastEmailedAt.slice(0, 10)
        : "",
      nextFollowUpAt: prospect.nextFollowUpAt
        ? prospect.nextFollowUpAt.slice(0, 10)
        : "",
      notes: prospect.notes || ""
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        ...form,
        lastCalledAt: form.lastCalledAt || null,
        lastEmailedAt: form.lastEmailedAt || null,
        nextFollowUpAt: form.nextFollowUpAt || null
      };

      const response = await fetch(
        editingId
          ? `${API_URL}/api/prospects/${editingId}`
          : `${API_URL}/api/prospects`,
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save prospect.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      setSuccess(
        editingId
          ? "Prospect updated successfully."
          : "Prospect added successfully."
      );

      await fetchProspects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const archiveProspect = async (id) => {
    if (!window.confirm("Archive this prospect?")) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/prospects/${id}/archive`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to archive prospect.");
      }

      setSuccess("Prospect archived.");
      await fetchProspects();
    } catch (err) {
      setError(err.message);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const isOverdue = (date) => {
    if (!date) return false;

    const due = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);

    return due < today;
  };

  return (
    <div className="prospecting-page">
      <div className="prospecting-header">
        <div>
          <span className="prospecting-eyebrow">QB REALTY GROUP</span>
          <h1>Prospecting</h1>
          <p>Build relationships. Identify opportunities. Win listings.</p>
        </div>

        <button className="prospecting-primary-button" onClick={openNewForm}>
          <Plus size={17} />
          Add Prospect
        </button>
      </div>

      <div className="prospecting-stats">
        <div className="prospecting-stat">
          <span>Total Prospects</span>
          <strong>{pagination.total}</strong>
        </div>

        <div className="prospecting-stat">
          <span>New Leads</span>
          <strong>
            {prospects.filter((item) => item.status === "New Lead").length}
          </strong>
        </div>

        <div className="prospecting-stat">
          <span>Interested</span>
          <strong>
            {prospects.filter((item) => item.status === "Interested").length}
          </strong>
        </div>

        <div className="prospecting-stat">
          <span>Follow-up Required</span>
          <strong>
            {prospects.filter(
              (item) => item.status === "Follow-up Required"
            ).length}
          </strong>
        </div>
      </div>

      {error && <div className="prospecting-alert error">{error}</div>}
      {success && <div className="prospecting-alert success">{success}</div>}

      <div className="prospecting-toolbar">
        <div className="prospecting-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search owners, addresses, phone or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>

        <button
          className={`prospecting-filter-button ${showArchived ? "active" : ""}`}
          onClick={() => setShowArchived((current) => !current)}
        >
          <Archive size={15} />
          {showArchived ? "Archived" : "Active"}
        </button>

        <button
          className="prospecting-refresh"
          onClick={fetchProspects}
          title="Refresh"
        >
          <RefreshCw size={16} />
        </button>
      </div>

      <div className="prospecting-table-container">
        <table className="prospecting-table">
          <thead>
            <tr>
              <th>OWNER / PROPERTY</th>
              <th>CONTACT</th>
              <th>STATUS</th>
              <th>LAST CONTACT</th>
              <th>NEXT FOLLOW-UP</th>
              <th>ACTIONS</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="prospecting-empty">
                  Loading prospects...
                </td>
              </tr>
            ) : prospects.length === 0 ? (
              <tr>
                <td colSpan="6" className="prospecting-empty">
                  No prospects found. Add your first property owner to get started.
                </td>
              </tr>
            ) : (
              prospects.map((prospect) => {
                const lastContact = [
                  prospect.lastCalledAt,
                  prospect.lastEmailedAt
                ]
                  .filter(Boolean)
                  .sort((a, b) => new Date(b) - new Date(a))[0];

                return (
                  <tr key={prospect._id}>
                    <td>
                      <div className="prospecting-owner">
                        <strong>{prospect.ownerName}</strong>
                        <span>
                          <MapPin size={13} />
                          {[
                            prospect.property?.street,
                            prospect.property?.apartment,
                            prospect.property?.city
                          ].filter(Boolean).join(", ") || "No property address"}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="prospecting-contact">
                        {prospect.phone && (
                          <a href={`tel:${prospect.phone}`}>
                            <Phone size={13} /> {prospect.phone}
                          </a>
                        )}
                        {prospect.email && (
                          <a href={`mailto:${prospect.email}`}>
                            <Mail size={13} /> {prospect.email}
                          </a>
                        )}
                        {!prospect.phone && !prospect.email && "—"}
                      </div>
                    </td>

                    <td>
                      <span className={`prospecting-status status-${prospect.status?.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
                        {prospect.status}
                      </span>
                    </td>

                    <td>{formatDate(lastContact)}</td>

                    <td>
                      <span className={isOverdue(prospect.nextFollowUpAt) ? "prospecting-overdue" : ""}>
                        {prospect.nextFollowUpAt && (
                          <CalendarDays size={13} />
                        )}
                        {formatDate(prospect.nextFollowUpAt)}
                      </span>
                    </td>

                    <td>
                      <div className="prospecting-actions">
                        <button
                          onClick={() => openEditForm(prospect)}
                          title="Edit prospect"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          onClick={() => archiveProspect(prospect._id)}
                          title="Archive prospect"
                        >
                          <Archive size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="prospecting-table-footer">
        Showing {prospects.length} of {pagination.total} prospects
      </div>

      {showForm && (
        <div className="prospecting-modal-backdrop">
          <div className="prospecting-modal">
            <div className="prospecting-modal-header">
              <div>
                <span className="prospecting-eyebrow">PROPERTY OWNER DATABASE</span>
                <h2>{editingId ? "Edit Prospect" : "Add Prospect"}</h2>
              </div>

              <button
                className="prospecting-close"
                onClick={() => setShowForm(false)}
                type="button"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="prospecting-form-section">
                <h3>Owner Information</h3>

                <div className="prospecting-form-grid">
                  <label>
                    Owner Name *
                    <input
                      required
                      value={form.ownerName}
                      onChange={(e) => updateField("ownerName", e.target.value)}
                      placeholder="Full name"
                    />
                  </label>

                  <label>
                    Phone
                    <input
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="Phone number"
                    />
                  </label>

                  <label>
                    Email
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      placeholder="Email address"
                    />
                  </label>

                  <label>
                    Lead Source
                    <input
                      value={form.source}
                      onChange={(e) => updateField("source", e.target.value)}
                      placeholder="Referral, expired, cold call..."
                    />
                  </label>
                </div>
              </div>

              <div className="prospecting-form-section">
                <h3>Property Information</h3>

                <div className="prospecting-form-grid">
                  <label className="full">
                    Street Address *
                    <input
                      required
                      value={form.property.street}
                      onChange={(e) => updateProperty("street", e.target.value)}
                      placeholder="Property street address"
                    />
                  </label>

                  <label>
                    Apartment / Unit
                    <input
                      value={form.property.apartment}
                      onChange={(e) => updateProperty("apartment", e.target.value)}
                    />
                  </label>

                  <label>
                    City
                    <input
                      value={form.property.city}
                      onChange={(e) => updateProperty("city", e.target.value)}
                    />
                  </label>

                  <label>
                    State
                    <input
                      value={form.property.state}
                      onChange={(e) => updateProperty("state", e.target.value)}
                    />
                  </label>

                  <label>
                    ZIP Code
                    <input
                      value={form.property.zipCode}
                      onChange={(e) => updateProperty("zipCode", e.target.value)}
                    />
                  </label>

                  <label>
                    Property Type
                    <select
                      value={form.property.propertyType}
                      onChange={(e) => updateProperty("propertyType", e.target.value)}
                    >
                      <option>Apartment</option>
                      <option>Condo</option>
                      <option>Co-op</option>
                      <option>Townhouse</option>
                      <option>Multi-family</option>
                      <option>Single-family</option>
                      <option>Commercial</option>
                      <option>Other</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="prospecting-form-section">
                <h3>Outreach & Follow-up</h3>

                <div className="prospecting-form-grid">
                  <label>
                    Lead Status
                    <select
                      value={form.status}
                      onChange={(e) => updateField("status", e.target.value)}
                    >
                      {STATUSES.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Last Called
                    <input
                      type="date"
                      value={form.lastCalledAt}
                      onChange={(e) => updateField("lastCalledAt", e.target.value)}
                    />
                  </label>

                  <label>
                    Last Emailed
                    <input
                      type="date"
                      value={form.lastEmailedAt}
                      onChange={(e) => updateField("lastEmailedAt", e.target.value)}
                    />
                  </label>

                  <label>
                    Next Follow-up
                    <input
                      type="date"
                      value={form.nextFollowUpAt}
                      onChange={(e) => updateField("nextFollowUpAt", e.target.value)}
                    />
                  </label>

                  <label className="full">
                    Notes
                    <textarea
                      rows="4"
                      value={form.notes}
                      onChange={(e) => updateField("notes", e.target.value)}
                      placeholder="Conversation history, property details, motivation, next steps..."
                    />
                  </label>
                </div>
              </div>

              <div className="prospecting-modal-footer">
                <button
                  type="button"
                  className="prospecting-secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="prospecting-primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Add Prospect"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Prospecting;
