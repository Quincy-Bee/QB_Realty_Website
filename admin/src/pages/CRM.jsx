
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Users,
  ChevronLeft,
  ChevronRight,
  Archive,
  RefreshCw,
  X,
  Tags,
  Pencil,
  Trash2,
  Check
} from "lucide-react";

import "./CRM.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

const AUDIENCES = [
  "Rental Leads",
  "Instagram",
  "Agent Database",
  "Landlords",
  "Expired"
];

const ROLES = [
  ["buyer", "Buyer"],
  ["seller", "Seller"],
  ["tenant", "Tenant"],
  ["landlord", "Landlord"],
  ["agent", "Agent"],
  ["broker", "Broker"],
  ["vendor", "Vendor"],
  ["property_manager", "Property Manager"],
  ["other", "Other"]
];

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
  const [audience, setAudience] = useState("");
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

  const [editingContact, setEditingContact] = useState(null);
  const [selectedAudiences, setSelectedAudiences] = useState([]);
  const [savingAudiences, setSavingAudiences] = useState(false);
  const [audienceError, setAudienceError] = useState("");

  const [deletingContactId, setDeletingContactId] = useState("");

  // Bulk management
  const [selectedContactIds, setSelectedContactIds] = useState([]);
  const [showBulkEditor, setShowBulkEditor] = useState(false);
  const [bulkRole, setBulkRole] = useState("__unchanged__");
  const [applyBulkAudiences, setApplyBulkAudiences] = useState(false);
  const [bulkAudiences, setBulkAudiences] = useState([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkError, setBulkError] = useState("");

  const selectedContacts = contacts.filter((contact) =>
    selectedContactIds.includes(contact._id)
  );

  const allVisibleSelected =
    contacts.length > 0 &&
    contacts.every((contact) => selectedContactIds.includes(contact._id));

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
      if (audience) params.set("audience", audience);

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
  }, [page, search, role, relationshipStatus, audience, showArchived]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const clearSelection = () => {
    setSelectedContactIds([]);
  };

  const toggleContactSelection = (contactId) => {
    setSelectedContactIds((current) =>
      current.includes(contactId)
        ? current.filter((id) => id !== contactId)
        : [...current, contactId]
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedContactIds((current) =>
        current.filter((id) => !contacts.some((contact) => contact._id === id))
      );
    } else {
      setSelectedContactIds((current) => [
        ...new Set([...current, ...contacts.map((contact) => contact._id)])
      ]);
    }
  };

  const openBulkEditor = () => {
    setBulkRole("__unchanged__");
    setApplyBulkAudiences(false);
    setBulkAudiences([]);
    setBulkError("");
    setShowBulkEditor(true);
  };

  const closeBulkEditor = () => {
    if (bulkProcessing) return;
    setShowBulkEditor(false);
    setBulkError("");
  };

  const toggleBulkAudience = (value) => {
    setBulkAudiences((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const handleBulkEdit = async (event) => {
    event.preventDefault();

    const changeRole = bulkRole !== "__unchanged__";
    const changeAudiences = applyBulkAudiences;

    if (!changeRole && !changeAudiences) {
      setBulkError("Choose at least one field to update.");
      return;
    }

    if (selectedContacts.length === 0) {
      setBulkError("Select at least one contact.");
      return;
    }

    const token = sessionStorage.getItem("qb_admin_token");

    if (!token) {
      setBulkError("Your session has expired. Please log in again.");
      return;
    }

    const payload = {};

    if (changeRole) {
      payload.roles = bulkRole === "__clear__" ? [] : [bulkRole];
    }

    if (changeAudiences) {
      payload.audiences = bulkAudiences;
    }

    setBulkProcessing(true);
    setBulkError("");
    setSuccessMessage("");

    let updated = 0;
    const failed = [];

    try {
      for (const contact of selectedContacts) {
        try {
          const response = await fetch(
            `${API_URL}/api/contacts/${contact._id}`,
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify(payload)
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Update failed.");
          }

          updated += 1;
        } catch (err) {
          failed.push(
            `${contact.displayName || "Contact"}: ${err.message}`
          );
        }
      }

      setShowBulkEditor(false);
      clearSelection();

      if (failed.length > 0) {
        setSuccessMessage(
          `${updated} of ${selectedContacts.length} contacts updated.`
        );
        setError(
          `${failed.length} contact(s) could not be updated: ${failed.join("; ")}`
        );
      } else {
        setSuccessMessage(
          `Successfully updated ${updated} contact${updated === 1 ? "" : "s"}.`
        );
      }

      await fetchContacts();
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedContacts.length === 0) return;

    const confirmed = window.confirm(
      `Permanently delete ${selectedContacts.length} selected contact(s)?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("qb_admin_token");

    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    setBulkProcessing(true);
    setError("");
    setSuccessMessage("");

    let deleted = 0;
    const failed = [];

    try {
      for (const contact of selectedContacts) {
        try {
          const response = await fetch(
            `${API_URL}/api/contacts/${contact._id}`,
            {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Delete failed.");
          }

          deleted += 1;
        } catch (err) {
          failed.push(
            `${contact.displayName || "Contact"}: ${err.message}`
          );
        }
      }

      clearSelection();

      if (failed.length > 0) {
        setSuccessMessage(
          `${deleted} of ${selectedContacts.length} contacts deleted.`
        );
        setError(
          `${failed.length} contact(s) could not be deleted: ${failed.join("; ")}`
        );
      } else {
        setSuccessMessage(
          `Successfully deleted ${deleted} contact${deleted === 1 ? "" : "s"}.`
        );
      }

      if (contacts.length === deleted && page > 1) {
        setPage((current) => current - 1);
      } else {
        await fetchContacts();
      }
    } finally {
      setBulkProcessing(false);
    }
  };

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
      clearSelection();
      setPage(1);
      setSearch("");
      setRole("");
      setRelationshipStatus("");
      setAudience("");
      setShowArchived(false);
    } catch (err) {
      setFormError(err.message || "Unable to create contact.");
    } finally {
      setSaving(false);
    }
  };

  const openAudienceEditor = (contact) => {
    setEditingContact(contact);
    setSelectedAudiences(
      Array.isArray(contact.audiences) ? [...contact.audiences] : []
    );
    setAudienceError("");
    setSuccessMessage("");
  };

  const closeAudienceEditor = () => {
    if (savingAudiences) return;
    setEditingContact(null);
    setSelectedAudiences([]);
    setAudienceError("");
  };

  const toggleAudience = (value) => {
    setSelectedAudiences((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  };

  const handleSaveAudiences = async (event) => {
    event.preventDefault();

    if (!editingContact) return;

    const token = sessionStorage.getItem("qb_admin_token");

    if (!token) {
      setAudienceError("Your session has expired. Please log in again.");
      return;
    }

    setSavingAudiences(true);
    setAudienceError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/contacts/${editingContact._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            audiences: selectedAudiences
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update contact audiences.");
      }

      setEditingContact(null);
      setSelectedAudiences([]);
      setSuccessMessage(
        `Audiences updated for ${editingContact.displayName || "contact"}.`
      );

      await fetchContacts();
    } catch (err) {
      setAudienceError(err.message || "Unable to update audiences.");
    } finally {
      setSavingAudiences(false);
    }
  };

  const handleDeleteContact = async (contact) => {
    const contactName = contact.displayName || "this contact";

    const confirmed = window.confirm(
      `Permanently delete ${contactName}?\n\nThis action cannot be undone. If you only want to correct its audience labels, choose Edit Audiences instead.`
    );

    if (!confirmed) return;

    const token = sessionStorage.getItem("qb_admin_token");

    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    setDeletingContactId(contact._id);
    setError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/contacts/${contact._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete contact.");
      }

      setSuccessMessage(`${contactName} was permanently deleted.`);
      clearSelection();

      if (contacts.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await fetchContacts();
      }
    } catch (err) {
      setError(err.message || "Unable to delete contact.");
    } finally {
      setDeletingContactId("");
    }
  };

  const handleSearch = (value) => {
    clearSelection();
    setSearch(value);
    setPage(1);
  };

  const handleRoleChange = (value) => {
    clearSelection();
    setRole(value);
    setPage(1);
  };

  const handleStatusChange = (value) => {
    clearSelection();
    setRelationshipStatus(value);
    setPage(1);
  };

  const handleAudienceChange = (value) => {
    clearSelection();
    setAudience(value);
    setPage(1);
  };

  const handleArchiveView = (archived) => {
    clearSelection();
    setShowArchived(archived);
    setPage(1);
  };

  const changePage = (nextPage) => {
    clearSelection();
    setPage(nextPage);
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

  const selectionCheckboxStyle = {
    width: "16px",
    height: "16px",
    accentColor: "#222",
    cursor: "pointer"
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
        <div className="crm-success-message">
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
          {ROLES.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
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

        <select
          value={audience}
          onChange={(event) => handleAudienceChange(event.target.value)}
          aria-label="Filter by audience"
        >
          <option value="">All Audiences</option>
          {AUDIENCES.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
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
            onClick={() => {
              clearSelection();
              fetchContacts();
            }}
            disabled={loading}
            aria-label="Refresh contacts"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        {selectedContactIds.length > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "12px",
              padding: "14px 18px",
              margin: "0 0 14px",
              border: "1px solid #dedede",
              borderRadius: "9px",
              background: "#fafafa"
            }}
          >
            <div>
              <strong>
                {selectedContactIds.length} selected
              </strong>
              <span style={{ marginLeft: "8px", color: "#777", fontSize: "13px" }}>
                on this page
              </span>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="crm-view-button"
                onClick={openBulkEditor}
                disabled={bulkProcessing}
              >
                <Tags size={15} />
                Bulk Edit
              </button>

              <button
                type="button"
                className="crm-view-button"
                onClick={handleBulkDelete}
                disabled={bulkProcessing}
                style={{ color: "#b42318" }}
              >
                <Trash2 size={15} />
                Delete Selected
              </button>

              <button
                type="button"
                className="crm-view-button"
                onClick={clearSelection}
                disabled={bulkProcessing}
              >
                <X size={15} />
                Clear
              </button>
            </div>
          </div>
        )}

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
              {search || role || relationshipStatus || audience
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
                  <th style={{ width: "42px" }}>
                    <input
                      type="checkbox"
                      style={selectionCheckboxStyle}
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all contacts on this page"
                    />
                  </th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th>Relationship</th>
                  <th>Audiences</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Source</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact._id}>
                    <td>
                      <input
                        type="checkbox"
                        style={selectionCheckboxStyle}
                        checked={selectedContactIds.includes(contact._id)}
                        onChange={() => toggleContactSelection(contact._id)}
                        aria-label={`Select ${contact.displayName}`}
                      />
                    </td>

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

                    <td>
                      <div className="crm-audience-list">
                        {contact.audiences?.length
                          ? contact.audiences.map((item) => (
                              <span className="crm-audience-tag" key={item}>
                                {item}
                              </span>
                            ))
                          : <span className="crm-no-audience">Unassigned</span>}
                      </div>
                    </td>

                    <td>{contact.email || "—"}</td>
                    <td>{contact.phone || "—"}</td>
                    <td>{formatLabel(contact.source)}</td>
                    <td>{formatDate(contact.updatedAt)}</td>

                    <td>
                      <div className="crm-actions">
                        <button
                          type="button"
                          className="crm-action-button"
                          onClick={() => openAudienceEditor(contact)}
                          title="Edit audiences"
                          aria-label={`Edit audiences for ${contact.displayName}`}
                        >
                          <Pencil size={14} />
                        </button>

                        <button
                          type="button"
                          className="crm-action-button crm-delete-button"
                          onClick={() => handleDeleteContact(contact)}
                          disabled={deletingContactId === contact._id}
                          title="Permanently delete (administrator only)"
                          aria-label={`Permanently delete ${contact.displayName}`}
                        >
                          {deletingContactId === contact._id
                            ? <span className="crm-button-loader" />
                            : <Trash2 size={14} />}
                        </button>
                      </div>
                    </td>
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
                onClick={() => changePage(page - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => changePage(page + 1)}
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>

      {showBulkEditor && (
        <div
          className="crm-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeBulkEditor();
          }}
        >
          <div className="crm-modal crm-audience-modal">
            <div className="crm-modal-heading">
              <div>
                <p className="crm-eyebrow">BULK CONTACT MANAGEMENT</p>
                <h2>Edit Selected Contacts</h2>
                <p>
                  Applying changes to {selectedContacts.length} selected contacts.
                </p>
              </div>

              <button
                type="button"
                className="crm-modal-close"
                onClick={closeBulkEditor}
                disabled={bulkProcessing}
                aria-label="Close bulk editor"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleBulkEdit}>
              <p className="crm-audience-help">
                Only fields you change below will be updated. All other
                contact information and communication permissions will remain
                unchanged.
              </p>

              <label className="crm-form-label" style={{ marginBottom: "18px" }}>
                Lead Type / Role
                <select
                  value={bulkRole}
                  onChange={(event) => setBulkRole(event.target.value)}
                  disabled={bulkProcessing}
                >
                  <option value="__unchanged__">Do not change existing roles</option>
                  <option value="__clear__">Clear roles</option>
                  {ROLES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>

              <label
                className="crm-audience-option"
                style={{ marginBottom: "12px" }}
              >
                <input
                  type="checkbox"
                  checked={applyBulkAudiences}
                  onChange={(event) => setApplyBulkAudiences(event.target.checked)}
                  disabled={bulkProcessing}
                />
                <span className="crm-custom-checkbox">
                  {applyBulkAudiences && <Check size={13} />}
                </span>
                <strong>Replace audience assignments</strong>
              </label>

              {applyBulkAudiences && (
                <>
                  <p className="crm-audience-help">
                    Every selected contact will receive exactly the audiences
                    checked below. Unchecked audiences will be removed.
                  </p>

                  <div className="crm-audience-options">
                    {AUDIENCES.map((item) => {
                      const checked = bulkAudiences.includes(item);

                      return (
                        <label
                          className={`crm-audience-option ${checked ? "selected" : ""}`}
                          key={item}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBulkAudience(item)}
                            disabled={bulkProcessing}
                          />
                          <span className="crm-custom-checkbox">
                            {checked && <Check size={13} />}
                          </span>
                          <span>{item}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              {bulkError && (
                <div className="crm-form-error">
                  {bulkError}
                </div>
              )}

              <div className="crm-modal-actions">
                <button
                  type="button"
                  className="crm-view-button"
                  onClick={closeBulkEditor}
                  disabled={bulkProcessing}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="crm-primary-button"
                  disabled={bulkProcessing}
                >
                  {bulkProcessing ? "Updating Contacts..." : "Update Selected"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingContact && (
        <div
          className="crm-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAudienceEditor();
          }}
        >
          <div className="crm-modal crm-audience-modal">
            <div className="crm-modal-heading">
              <div>
                <p className="crm-eyebrow">CONTACT MANAGEMENT</p>
                <h2>Edit Audiences</h2>
                <p>{editingContact.displayName}</p>
              </div>

              <button
                type="button"
                className="crm-modal-close"
                onClick={closeAudienceEditor}
                disabled={savingAudiences}
                aria-label="Close audience editor"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAudiences}>
              <p className="crm-audience-help">
                Select every audience this contact belongs to. These labels
                do not change the contact's role, relationship status, source,
                or communication permissions.
              </p>

              <div className="crm-audience-options">
                {AUDIENCES.map((item) => {
                  const checked = selectedAudiences.includes(item);

                  return (
                    <label
                      className={`crm-audience-option ${checked ? "selected" : ""}`}
                      key={item}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAudience(item)}
                        disabled={savingAudiences}
                      />
                      <span className="crm-custom-checkbox">
                        {checked && <Check size={13} />}
                      </span>
                      <span>{item}</span>
                    </label>
                  );
                })}
              </div>

              <p className="crm-selected-count">
                {selectedAudiences.length} of {AUDIENCES.length} audiences selected
              </p>

              {audienceError && (
                <div className="crm-form-error">
                  {audienceError}
                </div>
              )}

              <div className="crm-modal-actions">
                <button
                  type="button"
                  className="crm-view-button"
                  onClick={closeAudienceEditor}
                  disabled={savingAudiences}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="crm-primary-button"
                  disabled={savingAudiences}
                >
                  {savingAudiences ? "Saving..." : "Save Audiences"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddForm && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAddForm();
          }}
          className="crm-modal-backdrop"
        >
          <div className="crm-modal crm-add-modal">
            <div className="crm-modal-heading">
              <div>
                <p className="crm-eyebrow">CONTACT MANAGEMENT</p>
                <h2>Add Contact</h2>
                <p>Add a person or organization to your CRM.</p>
              </div>

              <button
                type="button"
                onClick={closeAddForm}
                disabled={saving}
                aria-label="Close form"
                className="crm-modal-close"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleCreateContact}>
              <div className="crm-form-grid">
                <label className="crm-form-label">
                  Contact Type
                  <select
                    name="entityType"
                    value={form.entityType}
                    onChange={updateForm}
                    disabled={saving}
                  >
                    <option value="person">Individual</option>
                    <option value="organization">Organization</option>
                  </select>
                </label>

                {form.entityType === "person" ? (
                  <>
                    <label className="crm-form-label">
                      First Name
                      <input
                        name="firstName"
                        value={form.firstName}
                        onChange={updateForm}
                        placeholder="First name"
                      />
                    </label>

                    <label className="crm-form-label">
                      Last Name
                      <input
                        name="lastName"
                        value={form.lastName}
                        onChange={updateForm}
                        placeholder="Last name"
                      />
                    </label>
                  </>
                ) : (
                  <label className="crm-form-label">
                    Organization Name
                    <input
                      name="organizationName"
                      value={form.organizationName}
                      onChange={updateForm}
                      placeholder="Company or organization"
                    />
                  </label>
                )}

                <label className="crm-form-label">
                  Email
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateForm}
                    placeholder="name@example.com"
                  />
                </label>

                <label className="crm-form-label">
                  Phone
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={updateForm}
                    placeholder="Primary phone"
                  />
                </label>

                <label className="crm-form-label">
                  Alternate Phone
                  <input
                    name="alternatePhone"
                    value={form.alternatePhone}
                    onChange={updateForm}
                    placeholder="Alternate phone"
                  />
                </label>

                <label className="crm-form-label">
                  Role
                  <select
                    name="role"
                    value={form.role}
                    onChange={updateForm}
                  >
                    <option value="">Select role</option>
                    {ROLES.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>

                <label className="crm-form-label">
                  Relationship Status
                  <select
                    name="relationshipStatus"
                    value={form.relationshipStatus}
                    onChange={updateForm}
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

                <label className="crm-form-label">
                  Source
                  <input
                    name="source"
                    value={form.source}
                    onChange={updateForm}
                    placeholder="Where did this contact come from?"
                  />
                </label>

                <label className="crm-form-label">
                  Source Details
                  <input
                    name="sourceDetails"
                    value={form.sourceDetails}
                    onChange={updateForm}
                    placeholder="Additional source information"
                  />
                </label>
              </div>

              <h3 className="crm-form-section-title">Address</h3>

              <div className="crm-form-grid">
                {[
                  ["street", "Street Address"],
                  ["apartment", "Apartment / Suite"],
                  ["city", "City"],
                  ["state", "State"],
                  ["zipCode", "ZIP Code"],
                  ["country", "Country"]
                ].map(([name, label]) => (
                  <label key={name} className="crm-form-label">
                    {label}
                    <input
                      name={name}
                      value={form[name]}
                      onChange={updateForm}
                    />
                  </label>
                ))}
              </div>

              {formError && (
                <div className="crm-form-error">
                  {formError}
                </div>
              )}

              <div className="crm-modal-actions">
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
