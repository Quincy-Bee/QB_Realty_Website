
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Users,
  ChevronLeft,
  ChevronRight,
  Archive,
  RefreshCw
} from "lucide-react";

import "./CRM.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5001";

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

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = sessionStorage.getItem("qb_admin_token");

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
          onClick={() => {
            console.log("Add contact workflow coming next.");
          }}
        >
          <Plus size={17} />
          Add Contact
        </button>
      </div>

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
    </section>
  );
}

export default CRM;
