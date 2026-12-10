
import {
  Building2,
  Users,
  Target,
  CalendarDays,
  ArrowUpRight,
  Plus
} from "lucide-react";

import "./Overview.css";

const metrics = [
  {
    label: "Total Contacts",
    value: "—",
    description: "Your CRM database",
    icon: Users,
  },
  {
    label: "Active Listings",
    value: "—",
    description: "Properties on the market",
    icon: Building2,
  },
  {
    label: "Prospects",
    value: "—",
    description: "Your prospecting pipeline",
    icon: Target,
  },
  {
    label: "Follow-ups",
    value: "—",
    description: "Upcoming activities",
    icon: CalendarDays,
  },
];

function Overview() {
  return (
    <div className="overview-page">
      <section className="welcome-section">
        <div>
          <p className="section-eyebrow">YOUR WORKSPACE</p>
          <h2>Welcome back.</h2>
          <p className="welcome-description">
            Here's what's happening with QB Realty Group.
          </p>
        </div>

        <button className="primary-button" type="button" disabled>
          <Plus size={17} />
          Add Contact
        </button>
      </section>

      <section className="metrics-grid">
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <div className="metric-card" key={metric.label}>
              <div className="metric-top">
                <span className="metric-label">{metric.label}</span>

                <div className="metric-icon">
                  <Icon size={19} strokeWidth={1.7} />
                </div>
              </div>

              <h3>{metric.value}</h3>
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

            <button className="text-button" type="button" disabled>
              View all <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="empty-state">
            <div className="empty-state-icon">
              <CalendarDays size={23} />
            </div>

            <h4>No activity yet</h4>

            <p>
              Your recent contacts, listings, and prospecting activity
              will appear here.
            </p>
          </div>
        </div>

        <div className="dashboard-panel tasks-panel">
          <div className="panel-heading">
            <div>
              <h3>Upcoming Follow-ups</h3>
              <p>Stay on top of your relationships</p>
            </div>
          </div>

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
        </div>
      </section>

      <footer className="dashboard-footer">
        QB Realty Group <span>•</span> Elevating Every Address.
      </footer>
    </div>
  );
}

export default Overview;
