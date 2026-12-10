
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Search, Plus, Users, ChevronLeft, ChevronRight, Archive,
  RefreshCw, X, Tags, Pencil, Trash2, Check, GripVertical,
  Copy, Mail, Phone, Globe, AtSign,
  MapPin, Clock, MessageSquare, Save, ArrowLeft, ExternalLink
} from "lucide-react";
import "./CRM.css";
import "./CRMProfile.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

const AUDIENCES = [
  "Rental Leads", "Instagram", "Agent Database", "Landlords", "Expired"
];

const ROLES = [
  ["buyer", "Buyer"],
  ["seller", "Seller"],
  ["tenant", "Tenant"],
  ["landlord", "Landlord"],
  ["agent", "Agent"],
  ["broker", "Broker"],
  ["property_manager", "Property Manager"],
  ["other", "Other"]
];

const STATUSES = [
  ["lead", "Lead"],
  ["active_client", "Active Client"],
  ["past_client", "Past Client"],
  ["professional_contact", "Professional Contact"],
  ["vendor", "Vendor"],
  ["inactive", "Inactive"],
  ["other", "Other"]
];

const INTERACTION_TYPES = [
  ["call", "Phone Call"],
  ["email", "Email"],
  ["text", "Text Message"],
  ["meeting", "Meeting"],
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
  instagram: "",
  website: "",
  birthday: "",
  role: "",
  relationshipStatus: "lead",
  source: "",
  sourceDetails: "",
  notes: "",
  street: "",
  apartment: "",
  city: "",
  state: "",
  zipCode: "",
  country: "United States"
};

const COLUMN_DEFAULTS = [
  42, 190, 110, 140, 180, 190, 130, 120, 110, 82
];

const COLUMN_MINIMUMS = [
  42, 120, 75, 95, 110, 120, 100, 85, 85, 82
];

const COLUMN_STORAGE_KEY = "qb-crm-column-widths";

function getSavedColumnWidths() {
  try {
    const saved = JSON.parse(localStorage.getItem(COLUMN_STORAGE_KEY));

    if (
      Array.isArray(saved) &&
      saved.length === COLUMN_DEFAULTS.length &&
      saved.every(Number.isFinite)
    ) {
      return saved.map((width, index) =>
        Math.max(COLUMN_MINIMUMS[index], width)
      );
    }
  } catch {
    // Use default widths.
  }

  return COLUMN_DEFAULTS;
}

function getToken() {
  return sessionStorage.getItem("qb_admin_token");
}

async function apiRequest(url, options = {}) {
  const token = getToken();

  if (!token) {
    throw new Error("Your session has expired. Please log in again.");
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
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

function formatLabel(value) {
  if (!value) return "—";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value, includeTime = false) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-US", includeTime
    ? {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }
    : {
        month: "short",
        day: "numeric",
        year: "numeric"
      }
  );
}

function getInitials(contact) {
  return (contact?.displayName || "Unknown")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function normalizeWebsite(value) {
  if (!value) return "";

  const trimmed = value.trim();

  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  return `https://${trimmed}`;
}

function normalizeInstagram(value) {
  if (!value) return "";

  const trimmed = value.trim();

  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  return `https://instagram.com/${trimmed.replace(/^@/, "")}`;
}

function CRM() {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [relationshipStatus, setRelationshipStatus] = useState("");
  const [audience, setAudience] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0, page: 1, limit: 25, pages: 0
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [editingContact, setEditingContact] = useState(null);
  const [selectedAudiences, setSelectedAudiences] = useState([]);
  const [savingAudiences, setSavingAudiences] = useState(false);
  const [audienceError, setAudienceError] = useState("");
  const [deletingContactId, setDeletingContactId] = useState("");
  const [savingRoleId, setSavingRoleId] = useState("");

  const [selectedContactIds, setSelectedContactIds] = useState([]);
  const [showBulkEditor, setShowBulkEditor] = useState(false);
  const [bulkRole, setBulkRole] = useState("__unchanged__");
  const [applyBulkAudiences, setApplyBulkAudiences] = useState(false);
  const [bulkAudiences, setBulkAudiences] = useState([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkError, setBulkError] = useState("");

  const [columnWidths, setColumnWidths] = useState(getSavedColumnWidths);
  const resizingRef = useRef(null);

  // Contact profile
  const [profileContact, setProfileContact] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  // Interaction history
  const [interactionNote, setInteractionNote] = useState("");
  const [interactionType, setInteractionType] = useState("call");
  const [savingInteraction, setSavingInteraction] = useState(false);
  const [interactionError, setInteractionError] = useState("");

  const selectedContacts = contacts.filter((contact) =>
    selectedContactIds.includes(contact._id)
  );

  const allVisibleSelected =
    contacts.length > 0 &&
    contacts.every((contact) =>
      selectedContactIds.includes(contact._id)
    );

  const clearSelection = () => setSelectedContactIds([]);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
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

      const data = await apiRequest(
        `${API_URL}/api/contacts?${params.toString()}`
      );

      setContacts(data.contacts || []);
      setPagination(data.pagination || {
        total: 0, page: 1, limit: 25, pages: 0
      });
    } catch (err) {
      setError(err.message || "Unable to retrieve contacts.");
      setContacts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, role, relationshipStatus, audience, showArchived]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const startColumnResize = (index, event) => {
    event.preventDefault();
    event.stopPropagation();

    resizingRef.current = {
      index,
      startX: event.clientX,
      startWidth: columnWidths[index]
    };

    const handlePointerMove = (moveEvent) => {
      if (!resizingRef.current) return;

      const {
        index: columnIndex,
        startX,
        startWidth
      } = resizingRef.current;

      const nextWidth = Math.max(
        COLUMN_MINIMUMS[columnIndex],
        startWidth + moveEvent.clientX - startX
      );

      setColumnWidths((current) => {
        const updated = [...current];
        updated[columnIndex] = nextWidth;

        try {
          localStorage.setItem(
            COLUMN_STORAGE_KEY,
            JSON.stringify(updated)
          );
        } catch {
          // Column resizing still works for this session.
        }

        return updated;
      });
    };

    const handlePointerUp = () => {
      resizingRef.current = null;
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.body.classList.remove("crm-column-resizing");
    };

    document.body.classList.add("crm-column-resizing");
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const resetColumnWidths = () => {
    setColumnWidths([...COLUMN_DEFAULTS]);

    try {
      localStorage.removeItem(COLUMN_STORAGE_KEY);
    } catch {
      // Defaults remain active for this session.
    }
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
        current.filter(
          (id) => !contacts.some((contact) => contact._id === id)
        )
      );
    } else {
      setSelectedContactIds((current) => [
        ...new Set([
          ...current,
          ...contacts.map((contact) => contact._id)
        ])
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

    if (!selectedContacts.length) {
      setBulkError("Select at least one contact.");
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
    setError("");
    setSuccessMessage("");

    let updated = 0;
    const failed = [];
    const total = selectedContacts.length;

    try {
      for (const contact of selectedContacts) {
        try {
          await apiRequest(`${API_URL}/api/contacts/${contact._id}`, {
            method: "PUT",
            body: JSON.stringify(payload)
          });
          updated += 1;
        } catch (err) {
          failed.push(`${contact.displayName}: ${err.message}`);
        }
      }

      setShowBulkEditor(false);
      clearSelection();

      if (failed.length) {
        setSuccessMessage(`${updated} of ${total} contacts updated.`);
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
    if (!selectedContacts.length) return;

    const confirmed = window.confirm(
      `Permanently delete ${selectedContacts.length} selected contact(s)?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setBulkProcessing(true);
    setError("");
    setSuccessMessage("");

    let deleted = 0;
    const failed = [];
    const total = selectedContacts.length;

    try {
      for (const contact of selectedContacts) {
        try {
          await apiRequest(`${API_URL}/api/contacts/${contact._id}`, {
            method: "DELETE"
          });
          deleted += 1;
        } catch (err) {
          failed.push(`${contact.displayName}: ${err.message}`);
        }
      }

      clearSelection();

      if (failed.length) {
        setSuccessMessage(`${deleted} of ${total} contacts deleted.`);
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

  const handleIndividualRoleChange = async (contact, newRole) => {
    setSavingRoleId(contact._id);
    setError("");
    setSuccessMessage("");

    try {
      await apiRequest(`${API_URL}/api/contacts/${contact._id}`, {
        method: "PUT",
        body: JSON.stringify({
          roles: newRole ? [newRole] : []
        })
      });

      setContacts((current) =>
        current.map((item) =>
          item._id === contact._id
            ? { ...item, roles: newRole ? [newRole] : [] }
            : item
        )
      );

      setSuccessMessage(
        `Role updated for ${contact.displayName || "contact"}.`
      );
    } catch (err) {
      setError(err.message || "Unable to update contact role.");
    } finally {
      setSavingRoleId("");
    }
  };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const openAddForm = () => {
    setForm({ ...EMPTY_FORM });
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
        firstName: form.entityType === "person" ? form.firstName.trim() : "",
        lastName: form.entityType === "person" ? form.lastName.trim() : "",
        organizationName: form.entityType === "organization"
          ? form.organizationName.trim()
          : "",
        email: form.email.trim(),
        phone: form.phone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        instagram: form.instagram.trim(),
        website: form.website.trim(),
        birthday: form.birthday || null,
        roles: form.role ? [form.role] : [],
        relationshipStatus: form.relationshipStatus,
        source: form.source.trim(),
        sourceDetails: form.sourceDetails.trim(),
        notes: form.notes.trim(),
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

      await apiRequest(`${API_URL}/api/contacts`, {
        method: "POST",
        body: JSON.stringify(payload)
      });

      setShowAddForm(false);
      setForm({ ...EMPTY_FORM });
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

    setSavingAudiences(true);
    setAudienceError("");
    setSuccessMessage("");

    try {
      await apiRequest(
        `${API_URL}/api/contacts/${editingContact._id}`,
        {
          method: "PUT",
          body: JSON.stringify({ audiences: selectedAudiences })
        }
      );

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
    const name = contact.displayName || "this contact";

    const confirmed = window.confirm(
      `Permanently delete ${name}?\n\nThis action cannot be undone. If you only want to correct its audience labels, choose Edit Audiences instead.`
    );

    if (!confirmed) return;

    setDeletingContactId(contact._id);
    setError("");
    setSuccessMessage("");

    try {
      await apiRequest(`${API_URL}/api/contacts/${contact._id}`, {
        method: "DELETE"
      });

      if (profileContact?._id === contact._id) {
        closeProfile();
      }

      setSuccessMessage(`${name} was permanently deleted.`);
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

  // PROFILE
  const openProfile = async (contact) => {
    setProfileContact(contact);
    setProfileLoading(true);
    setProfileError("");
    setProfileEditing(false);
    setProfileSaveError("");
    setCopyMessage("");
    setInteractionNote("");
    setInteractionType("call");
    setInteractionError("");

    try {
      const data = await apiRequest(
        `${API_URL}/api/contacts/${contact._id}`
      );

      setProfileContact(data.contact);
      setProfileForm(contactToForm(data.contact));
    } catch (err) {
      setProfileError(err.message || "Unable to load contact profile.");
    } finally {
      setProfileLoading(false);
    }
  };

  function closeProfile() {
    if (profileSaving || savingInteraction) return;

    setProfileContact(null);
    setProfileEditing(false);
    setProfileError("");
    setProfileSaveError("");
    setInteractionNote("");
    setInteractionError("");
    setCopyMessage("");
  }

  function contactToForm(contact) {
    return {
      entityType: contact.entityType || "person",
      firstName: contact.firstName || "",
      lastName: contact.lastName || "",
      organizationName: contact.organizationName || "",
      email: contact.email || "",
      phone: contact.phone || "",
      alternatePhone: contact.alternatePhone || "",
      instagram: contact.instagram || "",
      website: contact.website || "",
      birthday: contact.birthday
        ? new Date(contact.birthday).toISOString().slice(0, 10)
        : "",
      roles: Array.isArray(contact.roles) ? contact.roles : [],
      relationshipStatus: contact.relationshipStatus || "lead",
      source: contact.source || "",
      sourceDetails: contact.sourceDetails || "",
      notes: contact.notes || "",
      street: contact.address?.street || "",
      apartment: contact.address?.apartment || "",
      city: contact.address?.city || "",
      state: contact.address?.state || "",
      zipCode: contact.address?.zipCode || "",
      country: contact.address?.country || "United States"
    };
  }

  const updateProfileForm = (event) => {
    const { name, value } = event.target;

    setProfileForm((current) => ({
      ...current,
      [name]: value
    }));
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();

    if (!profileContact) return;

    setProfileSaving(true);
    setProfileSaveError("");
    setSuccessMessage("");

    try {
      const payload = {
        entityType: profileForm.entityType,
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        organizationName: profileForm.organizationName.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
        alternatePhone: profileForm.alternatePhone.trim(),
        instagram: profileForm.instagram.trim(),
        website: profileForm.website.trim(),
        birthday: profileForm.birthday || null,
        roles: profileForm.roles,
        relationshipStatus: profileForm.relationshipStatus,
        source: profileForm.source.trim(),
        sourceDetails: profileForm.sourceDetails.trim(),
        notes: profileForm.notes.trim(),
        address: {
          street: profileForm.street.trim(),
          apartment: profileForm.apartment.trim(),
          city: profileForm.city.trim(),
          state: profileForm.state.trim(),
          zipCode: profileForm.zipCode.trim(),
          country: profileForm.country.trim() || "United States"
        }
      };

      const data = await apiRequest(
        `${API_URL}/api/contacts/${profileContact._id}`,
        {
          method: "PUT",
          body: JSON.stringify(payload)
        }
      );

      const refreshed = await apiRequest(
        `${API_URL}/api/contacts/${profileContact._id}`
      );

      setProfileContact(refreshed.contact || data.contact);
      setProfileForm(contactToForm(refreshed.contact || data.contact));
      setProfileEditing(false);
      setSuccessMessage("Contact profile updated successfully.");

      await fetchContacts();
    } catch (err) {
      setProfileSaveError(err.message || "Unable to update contact.");
    } finally {
      setProfileSaving(false);
    }
  };

  const copyToClipboard = async (value, label) => {
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopyMessage(`${label} copied`);
      window.setTimeout(() => setCopyMessage(""), 2200);
    } catch {
      setCopyMessage("Unable to copy. Check browser permissions.");
      window.setTimeout(() => setCopyMessage(""), 3000);
    }
  };

  const handleSaveInteraction = async (event) => {
    event.preventDefault();

    if (!profileContact || !interactionNote.trim()) {
      setInteractionError("Enter a note before saving.");
      return;
    }

    setSavingInteraction(true);
    setInteractionError("");

    try {
      const data = await apiRequest(
        `${API_URL}/api/contacts/${profileContact._id}/interactions`,
        {
          method: "POST",
          body: JSON.stringify({
            note: interactionNote.trim(),
            type: interactionType
          })
        }
      );

      setProfileContact(data.contact);
      setInteractionNote("");
      setInteractionType("call");
      setSuccessMessage("Interaction added to contact history.");
      await fetchContacts();
    } catch (err) {
      setInteractionError(err.message || "Unable to save interaction.");
    } finally {
      setSavingInteraction(false);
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

  const selectionCheckboxStyle = {
    width: "16px",
    height: "16px",
    accentColor: "#222",
    cursor: "pointer"
  };

  const columnNames = [
    "Select", "Contact", "Role", "Relationship", "Audiences",
    "Email", "Phone", "Source", "Updated", "Actions"
  ];

  const profileAddress = profileContact
    ? [
        profileContact.address?.street,
        profileContact.address?.apartment,
        profileContact.address?.city,
        profileContact.address?.state,
        profileContact.address?.zipCode,
        profileContact.address?.country
      ].filter(Boolean).join(", ")
    : "";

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
        <div className="crm-success-message">{successMessage}</div>
      )}

      <div className="crm-summary">
        <div className="crm-summary-icon"><Users size={20} /></div>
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
          aria-label="Filter by contact status"
        >
          <option value="">All Statuses</option>
          {STATUSES.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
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
              {pagination.total} {pagination.total === 1 ? "record" : "records"}
            </p>
          </div>

          <div className="crm-table-tools">
            <button
              type="button"
              className="crm-reset-columns"
              onClick={resetColumnWidths}
              title="Restore default column widths"
            >
              Reset Columns
            </button>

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
        </div>

        {selectedContactIds.length > 0 && (
          <div className="crm-bulk-toolbar">
            <div>
              <strong>{selectedContactIds.length} selected</strong>
              <span> on this page</span>
            </div>

            <div className="crm-bulk-actions">
              <button
                type="button"
                className="crm-view-button"
                onClick={openBulkEditor}
                disabled={bulkProcessing}
              >
                <Tags size={15} /> Bulk Edit
              </button>

              <button
                type="button"
                className="crm-view-button crm-bulk-delete"
                onClick={handleBulkDelete}
                disabled={bulkProcessing}
              >
                <Trash2 size={15} /> Delete Selected
              </button>

              <button
                type="button"
                className="crm-view-button"
                onClick={clearSelection}
                disabled={bulkProcessing}
              >
                <X size={15} /> Clear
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
            <button type="button" onClick={fetchContacts}>Try Again</button>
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
              <colgroup>
                {columnWidths.map((width, index) => (
                  <col
                    key={columnNames[index]}
                    style={{ width: `${width}px` }}
                  />
                ))}
              </colgroup>

              <thead>
                <tr>
                  {columnNames.map((name, index) => (
                    <th
                      key={name}
                      className={index === 9 ? "crm-actions-column" : ""}
                      style={{ width: `${columnWidths[index]}px` }}
                    >
                      <div className="crm-th-content">
                        {index === 0 ? (
                          <input
                            type="checkbox"
                            style={selectionCheckboxStyle}
                            checked={allVisibleSelected}
                            onChange={toggleSelectAll}
                            aria-label="Select all contacts on this page"
                          />
                        ) : name}
                      </div>

                      {index !== 9 && (
                        <div
                          className="crm-column-resizer"
                          onPointerDown={(event) =>
                            startColumnResize(index, event)
                          }
                          title={`Drag to resize ${name} column`}
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`Resize ${name} column`}
                        >
                          <GripVertical size={13} />
                        </div>
                      )}
                    </th>
                  ))}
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
                          <button
                            type="button"
                            className="crm-profile-link"
                            onClick={() => openProfile(contact)}
                          >
                            {contact.displayName}
                          </button>
                          <span>
                            {contact.entityType === "organization"
                              ? "Organization"
                              : "Individual"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <select
                        className="crm-inline-role-select"
                        value={contact.roles?.[0] || ""}
                        onChange={(event) =>
                          handleIndividualRoleChange(
                            contact,
                            event.target.value
                          )
                        }
                        disabled={savingRoleId === contact._id}
                        aria-label={`Edit role for ${contact.displayName}`}
                        title="Change contact role"
                      >
                        <option value="">No Role</option>
                        {ROLES.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                      {savingRoleId === contact._id && (
                        <span className="crm-role-saving">Saving...</span>
                      )}
                    </td>

                    <td>
                      <span
                        className={`crm-status status-${contact.relationshipStatus}`}
                      >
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

                    <td className="crm-actions-column">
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
            <span>Page {pagination.page} of {pagination.pages}</span>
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

      {/* BULK EDIT */}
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
                <p>Applying changes to {selectedContacts.length} selected contacts.</p>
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
                contact information and communication permissions remain unchanged.
              </p>

              <label className="crm-form-label crm-bulk-role-label">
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

              <label className="crm-audience-option crm-bulk-replace-option">
                <input
                  type="checkbox"
                  checked={applyBulkAudiences}
                  onChange={(event) =>
                    setApplyBulkAudiences(event.target.checked)
                  }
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

              {bulkError && <div className="crm-form-error">{bulkError}</div>}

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

      {/* AUDIENCE EDITOR */}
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
                These labels do not change the contact's role, relationship
                status, source, or communication permissions.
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
                <div className="crm-form-error">{audienceError}</div>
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

      {/* ADD CONTACT */}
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
                  Instagram
                  <input
                    name="instagram"
                    value={form.instagram}
                    onChange={updateForm}
                    placeholder="@username"
                  />
                </label>

                <label className="crm-form-label">
                  Website
                  <input
                    name="website"
                    value={form.website}
                    onChange={updateForm}
                    placeholder="https://example.com"
                  />
                </label>

                <label className="crm-form-label">
                  Birthday
                  <input
                    type="date"
                    name="birthday"
                    value={form.birthday}
                    onChange={updateForm}
                  />
                </label>

                <label className="crm-form-label">
                  Role
                  <select name="role" value={form.role} onChange={updateForm}>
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
                    {STATUSES.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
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

              <label className="crm-form-label crm-full-field">
                General Notes
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={updateForm}
                  rows={3}
                  placeholder="General information about this contact..."
                />
              </label>

              {formError && <div className="crm-form-error">{formError}</div>}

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

      {/* FULL CONTACT PROFILE */}
      {profileContact && (
        <div
          className="crm-modal-backdrop crm-profile-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProfile();
          }}
        >
          <div className="crm-profile-modal">
            <div className="crm-profile-topbar">
              <button
                type="button"
                className="crm-profile-back"
                onClick={closeProfile}
                disabled={profileSaving || savingInteraction}
              >
                <ArrowLeft size={17} />
                Back to Contacts
              </button>

              <button
                type="button"
                className="crm-modal-close"
                onClick={closeProfile}
                disabled={profileSaving || savingInteraction}
                aria-label="Close profile"
              >
                <X size={21} />
              </button>
            </div>

            {profileLoading ? (
              <div className="crm-profile-loading">
                <div className="crm-loader" />
                Loading contact profile...
              </div>
            ) : profileError ? (
              <div className="crm-profile-error">{profileError}</div>
            ) : (
              <>
                <div className="crm-profile-header">
                  <div className="crm-profile-identity">
                    <div className="crm-profile-avatar">
                      {getInitials(profileContact)}
                    </div>
                    <div>
                      <p className="crm-eyebrow">CONTACT PROFILE</p>
                      <h2>{profileContact.displayName}</h2>
                      <div className="crm-profile-subtitle">
                        {profileContact.entityType === "organization"
                          ? "Organization"
                          : "Individual"}
                        {profileContact.roles?.length
                          ? ` · ${profileContact.roles.map(formatLabel).join(", ")}`
                          : ""}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="crm-primary-button"
                    onClick={() => {
                      setProfileForm(contactToForm(profileContact));
                      setProfileEditing((current) => !current);
                      setProfileSaveError("");
                    }}
                  >
                    <Pencil size={15} />
                    {profileEditing ? "Cancel Editing" : "Edit Profile"}
                  </button>
                </div>

                {copyMessage && (
                  <div className="crm-copy-feedback">{copyMessage}</div>
                )}

                {!profileEditing ? (
                  <>
                    <div className="crm-profile-quick-actions">
                      <div className="crm-profile-quick-card">
                        <div className="crm-profile-quick-icon">
                          <Mail size={17} />
                        </div>
                        <div className="crm-profile-quick-content">
                          <span>Email</span>
                          {profileContact.email ? (
                            <a href={`mailto:${profileContact.email}`}>
                              {profileContact.email}
                            </a>
                          ) : (
                            <strong>Not provided</strong>
                          )}
                        </div>
                        <button
                          type="button"
                          className="crm-copy-button"
                          disabled={!profileContact.email}
                          onClick={() =>
                            copyToClipboard(profileContact.email, "Email")
                          }
                        >
                          <Copy size={15} />
                          Copy
                        </button>
                      </div>

                      <div className="crm-profile-quick-card">
                        <div className="crm-profile-quick-icon">
                          <Phone size={17} />
                        </div>
                        <div className="crm-profile-quick-content">
                          <span>Phone</span>
                          {profileContact.phone ? (
                            <a href={`tel:${profileContact.phone}`}>
                              {profileContact.phone}
                            </a>
                          ) : (
                            <strong>Not provided</strong>
                          )}
                        </div>
                        <button
                          type="button"
                          className="crm-copy-button"
                          disabled={!profileContact.phone}
                          onClick={() =>
                            copyToClipboard(profileContact.phone, "Phone")
                          }
                        >
                          <Copy size={15} />
                          Copy
                        </button>
                      </div>
                    </div>

                    <div className="crm-profile-columns">
                      <div className="crm-profile-main">
                        <section className="crm-profile-section">
                          <div className="crm-profile-section-heading">
                            <h3>Contact Information</h3>
                            <span>PERSONAL DETAILS</span>
                          </div>

                          <div className="crm-profile-detail-grid">
                            <ProfileDetail label="First Name" value={profileContact.firstName} />
                            <ProfileDetail label="Last Name" value={profileContact.lastName} />
                            <ProfileDetail label="Organization" value={profileContact.organizationName} />
                            <ProfileDetail label="Alternate Phone" value={profileContact.alternatePhone} />
                            <ProfileDetail label="Birthday" value={formatDate(profileContact.birthday)} />
                            <ProfileDetail label="Relationship Status" value={formatLabel(profileContact.relationshipStatus)} />
                            <ProfileDetail label="Contact Type" value={formatLabel(profileContact.entityType)} />
                            <ProfileDetail label="Roles" value={profileContact.roles?.length ? profileContact.roles.map(formatLabel).join(", ") : "—"} />
                          </div>
                        </section>

                        <section className="crm-profile-section">
                          <div className="crm-profile-section-heading">
                            <h3>Online Presence</h3>
                          </div>

                          <div className="crm-profile-link-list">
                            {profileContact.instagram ? (
                              <a
                                href={normalizeInstagram(profileContact.instagram)}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <AtSign size={16} />
                                {profileContact.instagram}
                                <ExternalLink size={13} />
                              </a>
                            ) : (
                              <span className="crm-profile-muted">
                                <AtSign size={16} /> No Instagram provided
                              </span>
                            )}

                            {profileContact.website ? (
                              <a
                                href={normalizeWebsite(profileContact.website)}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Globe size={16} />
                                {profileContact.website}
                                <ExternalLink size={13} />
                              </a>
                            ) : (
                              <span className="crm-profile-muted">
                                <Globe size={16} /> No website provided
                              </span>
                            )}
                          </div>
                        </section>

                        <section className="crm-profile-section">
                          <div className="crm-profile-section-heading">
                            <h3>Address</h3>
                            <MapPin size={16} />
                          </div>
                          <p className="crm-profile-address">
                            {profileAddress || "No address provided."}
                          </p>
                        </section>

                        <section className="crm-profile-section">
                          <div className="crm-profile-section-heading">
                            <h3>General Notes</h3>
                          </div>
                          <p className="crm-profile-notes">
                            {profileContact.notes || "No general notes have been added."}
                          </p>
                        </section>

                        <section className="crm-profile-section">
                          <div className="crm-profile-section-heading">
                            <h3>Relationships</h3>
                          </div>

                          {profileContact.relationships?.length ? (
                            <div className="crm-profile-relationships">
                              {profileContact.relationships.map((item, index) => (
                                <div key={item._id || index}>
                                  <strong>
                                    {item.contact?.displayName || "Related contact"}
                                  </strong>
                                  <span>
                                    {formatLabel(item.relationshipType)}
                                  </span>
                                  {item.notes && <p>{item.notes}</p>}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="crm-profile-muted">
                              No related contacts recorded.
                            </p>
                          )}
                        </section>
                      </div>

                      <aside className="crm-profile-sidebar">
                        <section className="crm-profile-section">
                          <h3>CRM Details</h3>
                          <ProfileDetail label="Source" value={formatLabel(profileContact.source)} />
                          <ProfileDetail label="Source Details" value={profileContact.sourceDetails} />
                          <ProfileDetail
                            label="Assigned To"
                            value={profileContact.assignedTo?.name || "Unassigned"}
                          />
                          <ProfileDetail
                            label="Created By"
                            value={profileContact.createdBy?.name || "—"}
                          />
                          <ProfileDetail
                            label="Created"
                            value={formatDate(profileContact.createdAt)}
                          />
                          <ProfileDetail
                            label="Last Updated"
                            value={formatDate(profileContact.updatedAt)}
                          />
                        </section>

                        <section className="crm-profile-section">
                          <h3>Audiences</h3>
                          <div className="crm-profile-audiences">
                            {profileContact.audiences?.length
                              ? profileContact.audiences.map((item) => (
                                  <span key={item}>{item}</span>
                                ))
                              : <span className="crm-profile-muted">No audiences assigned</span>}
                          </div>
                        </section>

                        <section className="crm-profile-section">
                          <h3>Marketing Permissions</h3>
                          <ProfileDetail
                            label="Email Marketing"
                            value={formatLabel(
                              profileContact.communicationPreferences?.emailMarketing?.status || "unknown"
                            )}
                          />
                          <ProfileDetail
                            label="SMS Marketing"
                            value={formatLabel(
                              profileContact.communicationPreferences?.smsMarketing?.status || "unknown"
                            )}
                          />
                        </section>
                      </aside>
                    </div>
                  </>
                ) : (
                  <form
                    className="crm-profile-edit-form"
                    onSubmit={handleSaveProfile}
                  >
                    <h3>Edit Contact Information</h3>

                    <div className="crm-profile-edit-grid">
                      <label className="crm-form-label">
                        Contact Type
                        <select
                          name="entityType"
                          value={profileForm.entityType}
                          onChange={updateProfileForm}
                        >
                          <option value="person">Individual</option>
                          <option value="organization">Organization</option>
                        </select>
                      </label>

                      {profileForm.entityType === "person" ? (
                        <>
                          <ProfileInput label="First Name" name="firstName" value={profileForm.firstName} onChange={updateProfileForm} />
                          <ProfileInput label="Last Name" name="lastName" value={profileForm.lastName} onChange={updateProfileForm} />
                        </>
                      ) : (
                        <ProfileInput label="Organization Name" name="organizationName" value={profileForm.organizationName} onChange={updateProfileForm} />
                      )}

                      <ProfileInput label="Email" name="email" type="email" value={profileForm.email} onChange={updateProfileForm} />
                      <ProfileInput label="Phone" name="phone" value={profileForm.phone} onChange={updateProfileForm} />
                      <ProfileInput label="Alternate Phone" name="alternatePhone" value={profileForm.alternatePhone} onChange={updateProfileForm} />
                      <ProfileInput label="Instagram" name="instagram" value={profileForm.instagram} onChange={updateProfileForm} />
                      <ProfileInput label="Website" name="website" value={profileForm.website} onChange={updateProfileForm} />
                      <ProfileInput label="Birthday" name="birthday" type="date" value={profileForm.birthday} onChange={updateProfileForm} />

                      <label className="crm-form-label">
                        Role
                        <select
                          value={profileForm.roles?.[0] || ""}
                          onChange={(event) =>
                            setProfileForm((current) => ({
                              ...current,
                              roles: event.target.value
                                ? [event.target.value]
                                : []
                            }))
                          }
                        >
                          <option value="">No Role</option>
                          {ROLES.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="crm-form-label">
                        Relationship Status
                        <select
                          name="relationshipStatus"
                          value={profileForm.relationshipStatus}
                          onChange={updateProfileForm}
                        >
                          {STATUSES.map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </label>

                      <ProfileInput label="Source" name="source" value={profileForm.source} onChange={updateProfileForm} />
                      <ProfileInput label="Source Details" name="sourceDetails" value={profileForm.sourceDetails} onChange={updateProfileForm} />

                      <ProfileInput label="Street" name="street" value={profileForm.street} onChange={updateProfileForm} />
                      <ProfileInput label="Apartment / Suite" name="apartment" value={profileForm.apartment} onChange={updateProfileForm} />
                      <ProfileInput label="City" name="city" value={profileForm.city} onChange={updateProfileForm} />
                      <ProfileInput label="State" name="state" value={profileForm.state} onChange={updateProfileForm} />
                      <ProfileInput label="ZIP Code" name="zipCode" value={profileForm.zipCode} onChange={updateProfileForm} />
                      <ProfileInput label="Country" name="country" value={profileForm.country} onChange={updateProfileForm} />
                    </div>

                    <label className="crm-form-label crm-profile-edit-notes">
                      General Notes
                      <textarea
                        name="notes"
                        rows={4}
                        value={profileForm.notes}
                        onChange={updateProfileForm}
                      />
                    </label>

                    {profileSaveError && (
                      <div className="crm-form-error">{profileSaveError}</div>
                    )}

                    <div className="crm-modal-actions">
                      <button
                        type="button"
                        className="crm-view-button"
                        onClick={() => setProfileEditing(false)}
                        disabled={profileSaving}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="crm-primary-button"
                        disabled={profileSaving}
                      >
                        <Save size={15} />
                        {profileSaving ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                )}

                {/* INTERACTION HISTORY */}
                {!profileEditing && (
                  <section className="crm-interaction-section">
                    <div className="crm-profile-section-heading">
                      <div>
                        <h3>Notes & Interaction History</h3>
                        <p>Keep a dated record of conversations and follow-ups.</p>
                      </div>
                      <MessageSquare size={19} />
                    </div>

                    <form
                      className="crm-interaction-form"
                      onSubmit={handleSaveInteraction}
                    >
                      <div className="crm-interaction-form-row">
                        <label className="crm-form-label">
                          Interaction Type
                          <select
                            value={interactionType}
                            onChange={(event) =>
                              setInteractionType(event.target.value)
                            }
                            disabled={savingInteraction}
                          >
                            {INTERACTION_TYPES.map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <label className="crm-form-label">
                        Add an interaction note
                        <textarea
                          rows={3}
                          value={interactionNote}
                          onChange={(event) =>
                            setInteractionNote(event.target.value)
                          }
                          placeholder="Example: Spoke with client about their apartment search. They are looking for a two-bedroom in Brooklyn..."
                          disabled={savingInteraction}
                        />
                      </label>

                      {interactionError && (
                        <div className="crm-form-error">{interactionError}</div>
                      )}

                      <div className="crm-interaction-submit">
                        <button
                          type="submit"
                          className="crm-primary-button"
                          disabled={savingInteraction || !interactionNote.trim()}
                        >
                          <Plus size={15} />
                          {savingInteraction ? "Saving Interaction..." : "Add to History"}
                        </button>
                      </div>
                    </form>

                    <div className="crm-interaction-timeline">
                      {profileContact.interactionHistory?.length ? (
                        [...profileContact.interactionHistory]
                          .sort(
                            (a, b) =>
                              new Date(b.createdAt) - new Date(a.createdAt)
                          )
                          .map((item) => (
                            <div
                              className="crm-interaction-entry"
                              key={item._id}
                            >
                              <div className="crm-interaction-marker">
                                <Clock size={14} />
                              </div>
                              <div className="crm-interaction-entry-content">
                                <div className="crm-interaction-entry-meta">
                                  <strong>{formatLabel(item.type)}</strong>
                                  <span>{formatDate(item.createdAt, true)}</span>
                                </div>
                                <p>{item.note}</p>
                                <small>
                                  Added by {item.createdBy?.name || "CRM user"}
                                </small>
                              </div>
                            </div>
                          ))
                      ) : (
                        <div className="crm-interaction-empty">
                          <MessageSquare size={23} />
                          <strong>No interactions recorded yet</strong>
                          <span>Your saved calls, emails, meetings, and follow-ups will appear here.</span>
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function ProfileDetail({ label, value }) {
  return (
    <div className="crm-profile-detail">
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

function ProfileInput({
  label,
  name,
  value,
  onChange,
  type = "text"
}) {
  return (
    <label className="crm-form-label">
      {label}
      <input
        type={type}
        name={name}
        value={value || ""}
        onChange={onChange}
      />
    </label>
  );
}

export default CRM;
