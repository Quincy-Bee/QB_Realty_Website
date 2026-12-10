
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Users,
  ChevronLeft,
  ChevronRight,
  Archive,
  RefreshCw,
  X
} from "lucide-react";

import "./CRM.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

const EMPTY_FORM = {
  entityType: "person",
  firstName: "",
  lastName: "",
  organizationName: "",
  email: "",
  phone: "",
  alternatePhone: "",
  role: "",
  relationshipStatus: "lead",
  source: "",
  sourceDetails: "",
  street: "",
  apartment: "",
  city: "",
  state: "",
  zipCode: "",
  country: "United States"
};

function CRM() {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [relationshipStatus, setRelationshipStatus] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 25,
    pages: 0
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("qb_admin_token");

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
        isArchived: String(showArchived)
      });

      if (search.trim()) params.set("search", search.trim());
      if (role) params.set("role", role);
      if (relationshipStatus) {
        params.set("relationshipStatus", relationshipStatus);
      }

      const response = await fetch(
        `${API_URL}/api/contacts?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve contacts.");
      }

      setContacts(data.contacts || []);
      setPagination(data.pagination || {
        total: 0,
        page: 1,
        limit: 25,
        pages: 0
      });
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setContacts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, role, relationshipStatus, showArchived]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const updateForm = (event) => {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  const openAddForm = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setSuccessMessage("");
    setShowAddForm(true);
  };

  const closeAddForm = () => {
    if (saving) return;
    setShowAddForm(false);
    setFormError("");
  };

  const handleCreateContact = async (event) => {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    const token = sessionStorage.getItem("qb_admin_token");

    if (!token) {
      setFormError("Your session has expired. Please log in again.");
      return;
    }

    if (
      form.entityType === "person" &&
      !form.firstName.trim() &&
      !form.lastName.trim()
    ) {
      setFormError("Enter at least a first name or last name.");
      return;
    }

    if (
      form.entityType === "organization" &&
      !form.organizationName.trim()
    ) {
      setFormError("Enter an organization name.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        entityType: form.entityType,
        firstName: form.entityType === "person"
          ? form.firstName.trim()
          : "",
        lastName: form.entityType === "person"
          ? form.lastName.trim()
          : "",
        organizationName: form.entityType === "organization"
          ? form.organizationName.trim()
          : "",
        email: form.email.trim(),
        phone: form.phone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        roles: form.role ? [form.role] : [],
        relationshipStatus: form.relationshipStatus,
        source: form.source.trim(),
        sourceDetails: form.sourceDetails.trim(),
        address: {
          street: form.street.trim(),
          apartment: form.apartment.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          zipCode: form.zipCode.trim(),
          country: form.country.trim() || "United States"
        },
        communicationPreferences: {
          emailMarketing: { status: "unknown" },
          smsMarketing: { status: "unknown" }
        }
      };

      const response = await fetch(`${API_URL}/api/contacts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create contact.");
      }

      setShowAddForm(false);
      setForm(EMPTY_FORM);
      setSuccessMessage("Contact added successfully.");
      setPage(1);
      setSearch("");
      setRole("");
      setRelationshipStatus("");
      setShowArchived(false);

      await fetchContacts();
    } catch (err) {
      setFormError(err.message || "Unable to create contact.");
    } finally {
      setSaving(false);
    }
  };

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleRoleChange = (value) => {
    setRole(value);
    setPage(1);
  };

  const handleStatusChange = (value) => {
    setRelationshipStatus(value);
    setPage(1);
  };

  const handleArchiveView = (archived) => {
    setShowArchived(archived);
    setPage(1);
  };

  const getInitials = (contact) => {
    const name = contact.displayName || "Unknown";

    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  };

  const formatLabel = (value) => {
    if (!value) return "—";

    return value
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const fieldStyle = {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #d9dce2",
    borderRadius: "7px",
    fontSize: "14px",
    background: "#fff",
    color: "#222"
  };

  const labelStyle = {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
    fontSize: "13px",
    fontWeight: 600,
    color: "#454545"
  };

  return (
    <section className="crm-page">
      <div className="crm-heading">
        <div>
          <p className="crm-eyebrow">RELATIONSHIP MANAGEMENT</p>
          <h1>Contacts</h1>
          <p className="crm-description">
            Manage your clients, leads, and professional relationships.
          </p>
        </div>

        <button
          className="crm-primary-button"
          type="button"
          onClick={openAddForm}
        >
          <Plus size={17} />
          Add Contact
        </button>
      </div>

      {successMessage && (
        <div style={{
          padding: "12px 16px",
          marginBottom: "16px",
          borderRadius: "7px",
          background: "#edf8f0",
          color: "#236b38"
        }}>
          {successMessage}
        </div>
      )}

      <div className="crm-summary">
        <div className="crm-summary-icon">
          <Users size={20} />
        </div>

        <div>
          <span className="crm-summary-label">
            {showArchived ? "Archived Contacts" : "Total Contacts"}
          </span>
          <strong>{pagination.total}</strong>
        </div>
      </div>

      <div className="crm-toolbar">
        <div className="crm-search">
          <Search size={17} />

          <input
            type="search"
            placeholder="Search contacts..."
            value={search}
            onChange={(event) => handleSearch(event.target.value)}
          />
        </div>

        <select
          value={role}
          onChange={(event) => handleRoleChange(event.target.value)}
          aria-label="Filter by contact role"
        >
          <option value="">All Roles</option>
          <option value="buyer">Buyer</option>
          <option value="seller">Seller</option>
          <option value="tenant">Tenant</option>
          <option value="landlord">Landlord</option>
          <option value="agent">Agent</option>
          <option value="broker">Broker</option>
          <option value="vendor">Vendor</option>
          <option value="property_manager">Property Manager</option>
          <option value="other">Other</option>
        </select>

        <select
          value={relationshipStatus}
          onChange={(event) => handleStatusChange(event.target.value)}
          aria-label="Filter by relationship status"
        >
          <option value="">All Statuses</option>
          <option value="lead">Lead</option>
          <option value="active_client">Active Client</option>
          <option value="past_client">Past Client</option>
          <option value="professional_contact">Professional Contact</option>
          <option value="vendor">Vendor</option>
          <option value="inactive">Inactive</option>
          <option value="other">Other</option>
        </select>

        <button
          type="button"
          className={`crm-view-button ${!showArchived ? "active" : ""}`}
          onClick={() => handleArchiveView(false)}
        >
          Contacts
        </button>

        <button
          type="button"
          className={`crm-view-button ${showArchived ? "active" : ""}`}
          onClick={() => handleArchiveView(true)}
        >
          <Archive size={15} />
          Archived
        </button>
      </div>

      <div className="crm-table-container">
        <div className="crm-table-heading">
          <div>
            <h2>{showArchived ? "Archived Contacts" : "All Contacts"}</h2>
            <p>
              {pagination.total}{" "}
              {pagination.total === 1 ? "record" : "records"}
            </p>
          </div>

          <button
            type="button"
            className="crm-refresh-button"
            onClick={fetchContacts}
            disabled={loading}
            aria-label="Refresh contacts"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {loading ? (
          <div className="crm-message">
            <div className="crm-loader" />
            <p>Loading contacts...</p>
          </div>
        ) : error ? (
          <div className="crm-message crm-error">
            <p>{error}</p>
            <button type="button" onClick={fetchContacts}>
              Try Again
            </button>
          </div>
        ) : contacts.length === 0 ? (
          <div className="crm-message">
            <div className="crm-empty-icon">
              {showArchived ? <Archive size={24} /> : <Users size={24} />}
            </div>
            <h3>No contacts found</h3>
            <p>
              {search || role || relationshipStatus
                ? "Try adjusting your search or filters."
                : showArchived
                  ? "Archived contacts will appear here."
                  : "Your contacts will appear here once you add them."}
            </p>
          </div>
        ) : (
          <div className="crm-table-scroll">
            <table className="crm-table">
              <thead>
                <tr>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Relationship</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Source</th>
                  <th>Updated</th>
                </tr>
              </thead>

              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact._id}>
                    <td>
                      <div className="crm-contact-cell">
                        <div className="crm-avatar">
                          {getInitials(contact)}
                        </div>

                        <div className="crm-contact-name">
                          <strong>{contact.displayName}</strong>
                          <span>
                            {contact.entityType === "organization"
                              ? "Organization"
                              : "Individual"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="crm-role-list">
                        {contact.roles?.length
                          ? contact.roles.map((item) => (
                              <span key={item}>
                                {formatLabel(item)}
                              </span>
                            ))
                          : "—"}
                      </div>
                    </td>

                    <td>
                      <span className={`crm-status status-${contact.relationshipStatus}`}>
                        {formatLabel(contact.relationshipStatus)}
                      </span>
                    </td>

                    <td>{contact.email || "—"}</td>
                    <td>{contact.phone || "—"}</td>
                    <td>{formatLabel(contact.source)}</td>
                    <td>{formatDate(contact.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && pagination.pages > 1 && (
          <div className="crm-pagination">
            <span>
              Page {pagination.page} of {pagination.pages}
            </span>

            <div>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>

      {showAddForm && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAddForm();
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(15, 20, 30, 0.58)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px"
          }}
        >
          <div style={{
            background: "#fff",
            width: "100%",
            maxWidth: "760px",
            maxHeight: "90vh",
            overflowY: "auto",
            borderRadius: "12px",
            padding: "26px",
            boxShadow: "0 20px 60px rgba(0,0,0,.2)"
          }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "22px"
            }}>
              <div>
                <p className="crm-eyebrow">CONTACT MANAGEMENT</p>
                <h2 style={{ margin: "5px 0" }}>Add Contact</h2>
                <p style={{ margin: 0, color: "#777", fontSize: "14px" }}>
                  Add a person or organization to your CRM.
                </p>
              </div>

              <button
                type="button"
                onClick={closeAddForm}
                disabled={saving}
                aria-label="Close form"
                style={{
                  border: 0,
                  background: "transparent",
                  cursor: "pointer",
                  padding: "5px"
                }}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleCreateContact}>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "16px"
              }}>
                <label style={labelStyle}>
                  Contact Type
                  <select
                    name="entityType"
                    value={form.entityType}
                    onChange={updateForm}
                    style={fieldStyle}
                    disabled={saving}
                  >
                    <option value="person">Individual</option>
                    <option value="organization">Organization</option>
                  </select>
                </label>

                {form.entityType === "person" ? (
                  <>
                    <label style={labelStyle}>
                      First Name
                      <input
                        name="firstName"
                        value={form.firstName}
                        onChange={updateForm}
                        style={fieldStyle}
                        placeholder="First name"
                      />
                    </label>

                    <label style={labelStyle}>
                      Last Name
                      <input
                        name="lastName"
                        value={form.lastName}
                        onChange={updateForm}
                        style={fieldStyle}
                        placeholder="Last name"
                      />
                    </label>
                  </>
                ) : (
                  <label style={labelStyle}>
                    Organization Name
                    <input
                      name="organizationName"
                      value={form.organizationName}
                      onChange={updateForm}
                      style={fieldStyle}
                      placeholder="Company or organization"
                    />
                  </label>
                )}

                <label style={labelStyle}>
                  Email
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateForm}
                    style={fieldStyle}
                    placeholder="name@example.com"
                  />
                </label>

                <label style={labelStyle}>
                  Phone
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={updateForm}
                    style={fieldStyle}
                    placeholder="Primary phone"
                  />
                </label>

                <label style={labelStyle}>
                  Alternate Phone
                  <input
                    name="alternatePhone"
                    value={form.alternatePhone}
                    onChange={updateForm}
                    style={fieldStyle}
                    placeholder="Alternate phone"
                  />
                </label>

                <label style={labelStyle}>
                  Role
                  <select
                    name="role"
                    value={form.role}
                    onChange={updateForm}
                    style={fieldStyle}
                  >
                    <option value="">Select role</option>
                    <option value="buyer">Buyer</option>
                    <option value="seller">Seller</option>
                    <option value="tenant">Tenant</option>
                    <option value="landlord">Landlord</option>
                    <option value="agent">Agent</option>
                    <option value="broker">Broker</option>
                    <option value="vendor">Vendor</option>
                    <option value="property_manager">Property Manager</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Relationship Status
                  <select
                    name="relationshipStatus"
                    value={form.relationshipStatus}
                    onChange={updateForm}
                    style={fieldStyle}
                  >
                    <option value="lead">Lead</option>
                    <option value="active_client">Active Client</option>
                    <option value="past_client">Past Client</option>
                    <option value="professional_contact">Professional Contact</option>
                    <option value="vendor">Vendor</option>
                    <option value="inactive">Inactive</option>
                    <option value="other">Other</option>
                  </select>
                </label>

                <label style={labelStyle}>
                  Source
                  <input
                    name="source"
                    value={form.source}
                    onChange={updateForm}
                    style={fieldStyle}
                    placeholder="Where did this contact come from?"
                  />
                </label>

                <label style={labelStyle}>
                  Source Details
                  <input
                    name="sourceDetails"
                    value={form.sourceDetails}
                    onChange={updateForm}
                    style={fieldStyle}
                    placeholder="Additional source information"
                  />
                </label>
              </div>

              <h3 style={{
                margin: "24px 0 14px",
                fontSize: "15px",
                color: "#333"
              }}>
                Address
              </h3>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                gap: "16px"
              }}>
                {[
                  ["street", "Street Address"],
                  ["apartment", "Apartment / Suite"],
                  ["city", "City"],
                  ["state", "State"],
                  ["zipCode", "ZIP Code"],
                  ["country", "Country"]
                ].map(([name, label]) => (
                  <label key={name} style={labelStyle}>
                    {label}
                    <input
                      name={name}
                      value={form[name]}
                      onChange={updateForm}
                      style={fieldStyle}
                    />
                  </label>
                ))}
              </div>

              {formError && (
                <div style={{
                  marginTop: "18px",
                  padding: "12px",
                  background: "#fff0f0",
                  color: "#a32929",
                  borderRadius: "7px",
                  fontSize: "14px"
                }}>
                  {formError}
                </div>
              )}

              <div style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                marginTop: "24px"
              }}>
                <button
                  type="button"
                  className="crm-view-button"
                  onClick={closeAddForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="crm-primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving Contact..." : "Save Contact"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default CRM;
