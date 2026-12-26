
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  MapPin,
  BedDouble,
  Bath,
} from "lucide-react";
import "./Listings.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

const STATUSES = [
  "Coming Soon",
  "Active",
  "In Contract",
  "Sold",
  "Withdrawn",
  "Expired",
];

const LISTING_TYPES = ["For Sale", "For Rent"];
const PROPERTY_TYPES = ["Condo", "Co-op", "Townhouse", "Rental"];

const NEIGHBORHOODS = {
  Manhattan: [
    "Battery Park City", "Chelsea", "Chinatown", "East Village",
    "Financial District", "Flatiron", "Gramercy", "Greenwich Village",
    "Harlem", "Hell's Kitchen", "Inwood", "Kips Bay", "Lower East Side",
    "Midtown", "Morningside Heights", "SoHo", "Tribeca", "Upper East Side",
    "Upper West Side", "Washington Heights", "West Village",
  ],
  Brooklyn: [
    "Bedford-Stuyvesant", "Boerum Hill", "Brooklyn Heights", "Bushwick",
    "Carroll Gardens", "Clinton Hill", "Crown Heights", "Downtown Brooklyn",
    "DUMBO", "East Flatbush", "Flatbush", "Fort Greene", "Gowanus",
    "Greenpoint", "Park Slope", "Prospect Heights", "Red Hook", "Sunset Park",
    "Williamsburg",
  ],
  Queens: [
    "Astoria", "Bayside", "Corona", "Elmhurst", "Forest Hills", "Flushing",
    "Jackson Heights", "Jamaica", "Long Island City", "Maspeth", "Rego Park",
    "Ridgewood", "Sunnyside", "Woodside",
  ],
  Bronx: [
    "Baychester", "Belmont", "Concourse", "Fordham", "Highbridge",
    "Kingsbridge", "Morris Park", "Mott Haven", "Pelham Bay", "Riverdale",
    "Throgs Neck", "University Heights", "Wakefield",
  ],
  "Staten Island": [
    "Annadale", "Great Kills", "New Dorp", "Port Richmond", "St. George",
    "Tottenville",
  ],
};

const BOROUGHS = Object.keys(NEIGHBORHOODS);

const EMPTY_FORM = {
  listingUrl: "",
  listingType: "For Sale",
  propertyType: "Co-op",
  address: "",
  apartmentNumber: "",
  borough: "Brooklyn",
  neighborhood: "",
  city: "Brooklyn",
  state: "NY",
  zipCode: "",
  price: "",
  bedrooms: 1,
  bathrooms: 1,
  status: "Coming Soon",
  listingDate: "",
  description: "",
  images: "",
};

function currency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function getErrorMessage(data, fallback) {
  return data?.message || data?.error || fallback;
}

export default function Listings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const token = sessionStorage.getItem("qb_admin_token");

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(getErrorMessage(data, "Something went wrong."));
    }

    return data;
  }, [token]);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await request("/api/listings?page=1&limit=100");
      const records = Array.isArray(data)
        ? data
        : data.records || data.listings || data.data || [];

      setListings(records);
    } catch (err) {
      setError(err.message || "Unable to load listings.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const filteredListings = useMemo(() => {
    const term = search.trim().toLowerCase();

    return listings.filter((listing) => {
      const address = [
        listing.address?.street,
        listing.address?.apartment,
        listing.address?.city,
        listing.neighborhood,
        listing.borough,
      ].filter(Boolean).join(" ").toLowerCase();

      const matchesSearch =
        !term ||
        address.includes(term) ||
        String(listing.price || "").includes(term);

      const matchesStatus =
        statusFilter === "All" || listing.status === statusFilter;

      const listingType =
        listing.transactionType === "Sale"
          ? "For Sale"
          : listing.transactionType === "Rental"
            ? "For Rent"
            : "";

      const matchesType =
        typeFilter === "All" || listingType === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [listings, search, statusFilter, typeFilter]);

  const stats = useMemo(() => ({
    total: listings.length,
    active: listings.filter((item) => item.status === "Active").length,
    comingSoon: listings.filter((item) => item.status === "Coming Soon").length,
    inContract: listings.filter((item) => item.status === "In Contract").length,
  }), [listings]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  }

  function openEdit(listing) {
    setEditingId(listing._id);

    setForm({
      ...EMPTY_FORM,
      listingType:
        listing.transactionType === "Rental" ? "For Rent" : "For Sale",
      propertyType: listing.propertyType || "Co-op",
      address: listing.address?.street || "",
      apartmentNumber: listing.address?.apartment || "",
      borough: listing.borough || "Brooklyn",
      neighborhood: listing.neighborhood || "",
      city: listing.address?.city || listing.borough || "Brooklyn",
      state: listing.address?.state || "NY",
      zipCode: listing.address?.zipCode || "",
      price: listing.price ?? "",
      bedrooms: listing.bedrooms ?? 0,
      bathrooms: listing.bathrooms ?? 0,
      status: listing.status || "Coming Soon",
      listingDate: listing.listingDate
        ? String(listing.listingDate).slice(0, 10)
        : "",
      description: listing.description || "",
      listingUrl: listing.listingUrl || "",
      images: Array.isArray(listing.photos)
        ? listing.photos.join("\n")
        : "",
    });

    setModalOpen(true);
  }

  async function handleDelete(listing) {
    const propertyAddress = [
      listing.address?.street,
      listing.address?.apartment
        ? `#${listing.address.apartment}`
        : "",
    ].filter(Boolean).join(" ");

    const confirmed = window.confirm(
      `Permanently delete ${propertyAddress || "this listing"}?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(listing._id);
    setError("");

    try {
      await request(`/api/listings/${listing._id}`, {
        method: "DELETE",
      });

      setListings((current) =>
        current.filter((item) => item._id !== listing._id)
      );
    } catch (err) {
      setError(err.message || "Unable to delete listing.");
    } finally {
      setDeletingId(null);
    }
  }

  function updateField(event) {
    const { name, value } = event.target;

    if (name === "borough") {
      setForm((current) => ({
        ...current,
        borough: value,
        city: value,
        neighborhood: "",
      }));
      return;
    }

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      address: {
        street: form.address.trim(),
        apartment: form.apartmentNumber.trim(),
        city: form.city,
        state: form.state,
        zipCode: form.zipCode.trim(),
      },
      borough: form.borough,
      neighborhood: form.neighborhood,
      transactionType:
        form.listingType === "For Rent" ? "Rental" : "Sale",
      propertyType: form.propertyType,
      price: Number(form.price),
      bedrooms: Number(form.bedrooms || 0),
      bathrooms: Number(form.bathrooms || 0),
      status: form.status,
      listingDate: form.listingDate || null,
      description: form.description.trim(),
      listingUrl: form.listingUrl.trim(),
      photos: form.images
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
    };

    try {
      const path = editingId
        ? `/api/listings/${editingId}`
        : "/api/listings";

      await request(path, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });

      setModalOpen(false);
      setEditingId(null);
      setForm({ ...EMPTY_FORM });
      await loadListings();
    } catch (err) {
      setError(err.message || "Unable to save listing.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(listing, status) {
    try {
      await request(`/api/listings/${listing._id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });

      await loadListings();
    } catch (err) {
      setError(err.message || "Unable to update listing.");
    }
  }

  return (
    <main className="listings-page">
      <div className="listings-header">
        <div>
          <span className="listings-eyebrow">PROPERTY MANAGEMENT</span>
          <h1>Listings</h1>
          <p>Manage the properties represented by QB Realty Group.</p>
        </div>

        <button className="listings-primary-button" onClick={openCreate}>
          <Plus size={17} />
          Add Listing
        </button>
      </div>

      <section className="listings-stats">
        <div className="listing-stat">
          <span>Total Listings</span>
          <strong>{stats.total}</strong>
        </div>
        <div className="listing-stat">
          <span>Active</span>
          <strong>{stats.active}</strong>
        </div>
        <div className="listing-stat">
          <span>Coming Soon</span>
          <strong>{stats.comingSoon}</strong>
        </div>
        <div className="listing-stat">
          <span>In Contract</span>
          <strong>{stats.inContract}</strong>
        </div>
      </section>

      {error && (
        <div className="listings-error">
          {error}
          <button onClick={() => setError("")} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      <section className="listings-toolbar">
        <div className="listings-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search address, neighborhood..."
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="All">All Statuses</option>
          {STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
        >
          <option value="All">Sale & Rental</option>
          {LISTING_TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>

        <button
          className="listings-refresh"
          onClick={loadListings}
          title="Refresh listings"
        >
          <RefreshCw size={17} />
        </button>
      </section>

      <section className="listings-table-wrap">
        <div className="listings-table-heading">
          <h2>Property Portfolio</h2>
          <span>{filteredListings.length} properties</span>
        </div>

        {loading ? (
          <div className="listings-empty">Loading listings...</div>
        ) : filteredListings.length === 0 ? (
          <div className="listings-empty">
            <MapPin size={25} />
            <strong>No listings found</strong>
            <span>Add a property or adjust your search.</span>
          </div>
        ) : (
          <div className="listings-table-scroll">
            <table className="listings-table">
              <thead>
                <tr>
                  <th>Property</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Details</th>
                  <th>Status</th>
                  <th>Listed</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredListings.map((listing) => (
                  <tr key={listing._id}>
                    <td>
                      <div className="listing-property-cell">
                        <strong>
                          {listing.address?.street}
                          {listing.address?.apartment
                            ? ` #${listing.address.apartment}`
                            : ""}
                        </strong>
                        <span>
                          {listing.neighborhood || listing.borough}
                          {listing.borough ? `, ${listing.borough}` : ""}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="listing-type-label">
                        {listing.transactionType === "Rental"
                          ? "For Rent"
                          : "For Sale"}
                      </span>
                      <small>{listing.propertyType}</small>
                    </td>

                    <td className="listing-price">
                      {currency(listing.price)}
                    </td>

                    <td>
                      <div className="listing-details">
                        <span>
                          <BedDouble size={14} /> {listing.bedrooms ?? 0}
                        </span>
                        <span>
                          <Bath size={14} /> {listing.bathrooms ?? 0}
                        </span>
                      </div>
                    </td>

                    <td>
                      <select
                        className={`listing-status-select status-${String(
                          listing.status || "unknown"
                        ).toLowerCase().replaceAll(" ", "-")}`}
                        value={listing.status || ""}
                        onChange={(event) =>
                          updateStatus(listing, event.target.value)
                        }
                      >
                        {!listing.status && (
                          <option value="">No Status</option>
                        )}
                        {STATUSES.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </td>

                    <td className="listing-date">
                      {listing.listingDate
                        ? new Date(listing.listingDate).toLocaleDateString()
                        : new Date(listing.createdAt).toLocaleDateString()}
                    </td>

                    <td>
                      <div className="listing-action-buttons">
                        <button
                          className="listing-edit-button"
                          onClick={() => openEdit(listing)}
                          title="Edit listing"
                          type="button"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="listing-delete-button"
                          onClick={() => handleDelete(listing)}
                          title="Permanently delete listing"
                          type="button"
                          disabled={deletingId === listing._id}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="listings-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <form className="listings-modal" onSubmit={handleSubmit}>
            <div className="listings-modal-header">
              <div>
                <span className="listings-eyebrow">PROPERTY DETAILS</span>
                <h2>{editingId ? "Edit Listing" : "Add Listing"}</h2>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className="listings-form-grid">
              <label>
                Listing Type *
                <select
                  name="listingType"
                  value={form.listingType}
                  onChange={updateField}
                  required
                >
                  {LISTING_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label>
                Property Type *
                <select
                  name="propertyType"
                  value={form.propertyType}
                  onChange={updateField}
                  required
                >
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>

              <label className="listing-full-width">
                Street Address *
                <input
                  name="address"
                  value={form.address}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                Apartment / Unit
                <input
                  name="apartmentNumber"
                  value={form.apartmentNumber}
                  onChange={updateField}
                />
              </label>

              <label>
                Borough *
                <select
                  name="borough"
                  value={form.borough}
                  onChange={updateField}
                  required
                >
                  {BOROUGHS.map((borough) => (
                    <option key={borough}>{borough}</option>
                  ))}
                </select>
              </label>

              <label>
                Neighborhood *
                <select
                  name="neighborhood"
                  value={form.neighborhood}
                  onChange={updateField}
                  required
                >
                  <option value="">Select Neighborhood</option>
                  {(NEIGHBORHOODS[form.borough] || []).map((neighborhood) => (
                    <option key={neighborhood}>{neighborhood}</option>
                  ))}
                </select>
              </label>

              <label>
                City *
                <input
                  name="city"
                  value={form.city}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                State *
                <input
                  name="state"
                  value={form.state}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                ZIP Code *
                <input
                  name="zipCode"
                  value={form.zipCode}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                Price *
                <input
                  name="price"
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                Bedrooms
                <input
                  name="bedrooms"
                  type="number"
                  min="0"
                  value={form.bedrooms}
                  onChange={updateField}
                />
              </label>

              <label>
                Bathrooms
                <input
                  name="bathrooms"
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.bathrooms}
                  onChange={updateField}
                />
              </label>

              <label>
                Status
                <select
                  name="status"
                  value={form.status}
                  onChange={updateField}
                >
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>

              <label>
                Listing Date
                <input
                  name="listingDate"
                  type="date"
                  value={form.listingDate}
                  onChange={updateField}
                />
              </label>

              <label className="listing-full-width">
                Description
                <textarea
                  name="description"
                  rows="4"
                  value={form.description}
                  onChange={updateField}
                />
              </label>

              <label className="listing-full-width">
                External Listing URL
                <input
                  type="url"
                  name="listingUrl"
                  value={form.listingUrl}
                  onChange={updateField}
                  placeholder="https://streeteasy.com/..."
                />
                <small>
                  Add the StreetEasy or other public property listing link.
                </small>
              </label>

              <label className="listing-full-width">
                Photo URLs
                <textarea
                  name="images"
                  rows="3"
                  value={form.images}
                  onChange={updateField}
                  placeholder="Paste one image URL per line"
                />
                <small>
                  One URL per line. Image uploads can be added later.
                </small>
              </label>
            </div>

            <div className="listings-modal-actions">
              <button
                type="button"
                className="listings-cancel-button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="listings-primary-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Listing"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
