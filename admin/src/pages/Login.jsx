
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "./Login.css";

function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="auth-loading">
        <span>QB REALTY</span>
        <p>Loading...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to log in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand">
          <div className="login-brand-mark">QB</div>
          <div>
            <span>QB REALTY</span>
            <small>GROUP</small>
          </div>
        </div>

        <div className="login-brand-message">
          <p>ELEVATING EVERY ADDRESS.</p>
          <h1>Real estate.<br />Managed with purpose.</h1>
          <span>QB Realty Group Administration</span>
        </div>

        <div className="login-brand-footer">
          NEW YORK · REAL ESTATE
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-container">
          <div className="login-mobile-brand">
            <div className="login-brand-mark">QB</div>
            <span>QB REALTY GROUP</span>
          </div>

          <div className="login-heading">
            <div className="login-lock-icon">
              <LockKeyhole size={19} />
            </div>

            <p className="login-eyebrow">ADMINISTRATION</p>
            <h2>Welcome back.</h2>
            <p>Sign in to access your workspace.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                autoComplete="username"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button
              className="login-submit"
              type="submit"
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign in"}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="login-security-note">
            <LockKeyhole size={13} />
            Secure administrator access
          </p>
        </div>

        <footer className="login-footer">
          © {new Date().getFullYear()} QB Realty Group. All rights reserved.
        </footer>
      </section>
    </main>
  );
}

export default Login;
