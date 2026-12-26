
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  Users,
  Target,
  Send,
  UserRound,
  Settings,
  LogOut,
  House,
  FileUp,
  ExternalLink,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "./Sidebar.css";

const navigation = [
  { name: "Overview", path: "/", icon: LayoutDashboard },
  { name: "Listings", path: "/listings", icon: Building2 },
  { name: "CRM", path: "/crm", icon: Users },
  { name: "Import Contacts", path: "/crm/import", icon: FileUp },
  { name: "Prospecting", path: "/prospecting", icon: Target },
  { name: "Reachout", path: "/reachout", icon: Send },
];

const management = [
  { name: "Team", path: "/team", icon: UserRound },
  { name: "Settings", path: "/settings", icon: Settings },
];

function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">QB</div>
        <div className="brand-copy">
          <span className="brand-name">QB REALTY</span>
          <span className="brand-subtitle">GROUP</span>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav">
          {navigation.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/" || path === "/crm"}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">MANAGEMENT</p>
        <nav className="sidebar-nav">
          {management.map(({ name, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{name}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-company">
          <House size={16} />
          <span>QB REALTY GROUP, LLC.</span>
        </div>

        <a
          href="https://www.qbrealtyny.com"
          target="_blank"
          rel="noopener noreferrer"
          className="nav-link website-link"
        >
          <ExternalLink size={18} strokeWidth={1.8} />
          <span>Back to Website</span>
        </a>

        <button
          className="logout-button"
          type="button"
          onClick={handleLogout}
        >
          <LogOut size={17} />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;