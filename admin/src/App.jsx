
import { Routes, Route } from "react-router-dom";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import ProtectedRoute from "./components/ProtectedRoute";

import Overview from "./pages/Overview";
import CRM from "./pages/CRM";
import CRMImport from "./pages/CRMImport";
import Login from "./pages/Login";

import Prospecting from "./pages/Prospecting";
import Listings from "./pages/Listings";

import "./App.css";

function PlaceholderPage({ title }) {
  return (
    <div className="placeholder-page">
      <p className="section-eyebrow">QB REALTY WORKSPACE</p>
      <h2>{title}</h2>
      <p>This section is being built.</p>
    </div>
  );
}

function DashboardLayout() {
  return (
    <div className="app-layout">
      <Sidebar />

      <main className="main-content">
        <Header />

        <div className="page-content">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route
              path="/listings"
              element={<Listings />}
            />
            <Route path="/crm" element={<CRM />} />
            <Route path="/crm/import" element={<CRMImport />} />
            <Route
              path="/prospecting"
              element={<Prospecting />}
            />
            <Route
              path="/reachout"
              element={<PlaceholderPage title="Reachout" />}
            />
            <Route
              path="/team"
              element={<PlaceholderPage title="Team" />}
            />
            <Route
              path="/settings"
              element={<PlaceholderPage title="Settings" />}
            />
            <Route
              path="*"
              element={<PlaceholderPage title="Page not found" />}
            />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/*" element={<DashboardLayout />} />
      </Route>
    </Routes>
  );
}

export default App;
