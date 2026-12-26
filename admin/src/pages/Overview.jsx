
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Users,
  Target,
  CalendarDays,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Clock,
  Activity,
  AlertCircle
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Overview.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5001"
).replace(/\/$/, "");

const formatDate = (date) => {
  if (!date) return "No due date";

  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
};

const metricsConfig = [
  {
    key: "contacts",
    label: "Total Contacts",
    description: "Your CRM database",
    icon: Users
  },
  {
    key: "listings",
    label: "Active Listings",
    description: "Properties on the market",
    icon: Building2
  },
  {
    key: "prospects",
    label: "Prospects",
    description: "Your prospecting pipeline",
    icon: Target
  },
  {
    key: "followUps",
    label: "Pending Follow-ups",
    description: "Tasks still requiring attention",
    icon: CalendarDays
  }
];

function Overview() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState({
    contacts: 0,
    listings: 0,
    prospects: 0,
    followUps: 0
  });

  const [activities, setActivities] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`
      };

      const requests = [
        "/api/contacts?limit=1",
        "/api/listings?status=Active&limit=1",
        "/api/prospects?limit=1",
        "/api/follow-ups?status=Pending&limit=1",
        "/api/activities?limit=5",
        "/api/follow-ups?due=overdue&limit=5",
        "/api/follow-ups?due=upcoming&limit=5"
      ];

      const responses = await Promise.all(
        requests.map((endpoint) =>
          fetch(`${API_URL}${endpoint}`, { headers })
        )
      );

      const data = await Promise.all(
        responses.map(async (response) => {
          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.message || "Unable to load dashboard.");
          }

          return result;
        })
      );

      setMetrics({
        contacts: data[0].pagination?.total ?? 0,
        listings: data[1].pagination?.total ?? 0,
        prospects: data[2].pagination?.total ?? 0,
        followUps: data[3].pagination?.total ?? 0
      });

      setActivities(data[4].activities || []);

      const overdue = (data[5].followUps || []).map((item) => ({
        ...item,
        isOverdue: true
      }));

      const upcoming = (data[6].followUps || []).map((item) => ({
        ...item,
        isOverdue: false
      }));

      setFollowUps(
        [...overdue, ...upcoming]
          .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
          .slice(0, 7)
      );
    } catch (err) {
      setError(err.message || "Unable to load dashboard information.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="overview-page">
      <section className="welcome-section">
        <div>
          <p className="section-eyebrow">YOUR WORKSPACE</p>
          <h2>Welcome back, CEO.</h2>
          <p className="welcome-description">
            Here's what's happening with QB Realty Group.
          </p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={() => navigate("/crm")}
        >
          <Plus size={17} />
          Open CRM
        </button>
      </section>

      {error && (
        <div className="overview-error">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button type="button" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      )}

      <section className="metrics-grid">
        {metricsConfig.map((metric) => {
          const Icon = metric.icon;

          return (
            <div className="metric-card" key={metric.key}>
              <div className="metric-top">
                <span className="metric-label">{metric.label}</span>

                <div className="metric-icon">
                  <Icon size={19} strokeWidth={1.7} />
                </div>
              </div>

              <h3>
                {loading ? "—" : metrics[metric.key].toLocaleString()}
              </h3>

              <p>{metric.description}</p>
            </div>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-panel activity-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent Activity</h3>
              <p>Your latest business activity</p>
            </div>

            <button
              className="text-button"
              type="button"
              onClick={() => navigate("/crm")}
            >
              View CRM <ArrowUpRight size={15} />
            </button>
          </div>

          {loading ? (
            <div className="dashboard-loading">
              <RefreshCw size={19} className="loading-icon" />
              Loading activity...
            </div>
          ) : activities.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <Activity size={23} />
              </div>

              <h4>No activity yet</h4>
              <p>
                Your recent contacts, listings, and prospecting activity
                will appear here.
              </p>
            </div>
          ) : (
            <div className="activity-list">
              {activities.map((item) => (
                <div className="activity-item" key={item._id}>
                  <div className="activity-item-icon">
                    <Activity size={16} />
                  </div>

                  <div className="activity-item-content">
                    <p>{item.description || item.action || "Activity recorded"}</p>
                    <span>
                      {item.entityType || "Record"} ·{" "}
                      {item.performedBy?.name || "Team member"}
                    </span>
                  </div>

                  <time>{formatDate(item.createdAt)}</time>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="dashboard-panel tasks-panel">
          <div className="panel-heading">
            <div>
              <h3>Upcoming Follow-ups</h3>
              <p>Stay on top of your relationships</p>
            </div>
          </div>

          {loading ? (
            <div className="dashboard-loading">
              <RefreshCw size={19} className="loading-icon" />
              Loading follow-ups...
            </div>
          ) : followUps.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <CalendarDays size={23} />
              </div>

              <h4>Nothing scheduled</h4>
              <p>
                Reminders and follow-up tasks will appear here once
                you start adding them.
              </p>
            </div>
          ) : (
            <div className="follow-up-list">
              {followUps.map((item) => (
                <div className="follow-up-item" key={item._id}>
                  <div className="follow-up-item-icon">
                    <Clock size={16} />
                  </div>

                  <div className="follow-up-item-content">
                    <p>{item.title}</p>
                    <span>
                      {item.entityType || "Follow-up"}
                    </span>
                  </div>

                  <div className="follow-up-date">
                    <span className={item.isOverdue ? "overdue-label" : ""}>
                      {item.isOverdue ? "Overdue" : formatDate(item.dueAt)}
                    </span>
                    {item.isOverdue && (
                      <small>{formatDate(item.dueAt)}</small>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="dashboard-quick-actions">
        <div>
          <h3>Quick Access</h3>
          <p>Jump back into your workspace.</p>
        </div>

        <button type="button" onClick={() => navigate("/listings")}>
          <Building2 size={17} />
          Listings
          <ArrowUpRight size={14} />
        </button>

        <button type="button" onClick={() => navigate("/prospecting")}>
          <Target size={17} />
          Prospecting
          <ArrowUpRight size={14} />
        </button>

        <button type="button" onClick={() => navigate("/crm")}>
          <Users size={17} />
          CRM
          <ArrowUpRight size={14} />
        </button>
      </section>

      <footer className="dashboard-footer">
        QB Realty Group <span>•</span> Elevating Every Address.
      </footer>
    </div>
  );
}

export default Overview;
