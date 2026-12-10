
import { useLocation } from "react-router-dom";
import { Bell, Search } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "./Header.css";

const pageTitles = {
  "/": "Overview",
  "/listings": "Listings",
  "/crm": "CRM",
  "/prospecting": "Prospecting",
  "/reachout": "Reachout",
  "/team": "Team",
  "/settings": "Settings",
};

function getInitials(name) {
  if (!name) return "QB";

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function Header() {
  const location = useLocation();
  const { user } = useAuth();

  const title = pageTitles[location.pathname] || "Dashboard";
  const initials = getInitials(user?.name);

  return (
    <header className="top-header">
      <div className="header-title">
        <p className="header-eyebrow">QB REALTY GROUP</p>
        <h1>{title}</h1>
      </div>

      <div className="header-actions">
        <button
          className="header-icon-button"
          type="button"
          aria-label="Search"
        >
          <Search size={19} />
        </button>

        <button
          className="header-icon-button"
          type="button"
          aria-label="Notifications"
        >
          <Bell size={19} />
        </button>

        <div className="header-profile">
          {user?.headshot ? (
            <img
              className="profile-avatar"
              src={user.headshot}
              alt={user.name || "Administrator"}
            />
          ) : (
            <div className="profile-avatar">
              {initials}
            </div>
          )}

          <div className="header-profile-info">
            <span className="header-profile-name">
              {user?.name || "Administrator"}
            </span>

            <span className="header-profile-role">
              {user?.role || "Admin"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
