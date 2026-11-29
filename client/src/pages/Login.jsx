import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Package,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/authcontext';

export default function Login() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <p className="status-text">Loading...</p>;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-showcase" aria-label="BaiParts inventory">
        <div className="login-brand">
          <span className="login-brand-mark"><Boxes size={22} strokeWidth={2} /></span>
          <span>
            <strong>BaiParts</strong>
            <small>Motor parts, made simple</small>
          </span>
        </div>

        <div className="login-hero-content">
          <span className="login-kicker"><span /> INVENTORY, WITHOUT THE GUESSWORK</span>
          <h2>
            Keep your parts
            <br />
            <span>business moving.</span>
          </h2>
          <p>One clear workspace for inventory, sales, and every branch.</p>
        </div>

        <div className="login-visual" aria-hidden="true">
          <div className="login-visual-orbit" />
          <div className="login-visual-mark"><Package size={23} /></div>
          <div className="login-visual-main">
            <span className="login-visual-icon"><Wrench size={20} /></span>
            <span className="login-visual-copy">
              <strong>Parts &amp; inventory</strong>
              <small>Everything in its place</small>
            </span>
            <CheckCircle2 className="login-visual-check" size={19} />
          </div>
          <div className="login-visual-stat">
            <span className="login-stat-icon"><TrendingUp size={17} /></span>
            <span><small>Daily operations</small><strong>Running smoothly</strong></span>
          </div>
        </div>

        <div className="login-showcase-footer">
          <ShieldCheck size={16} />
          <span>Private and secure workspace</span>
        </div>
      </section>

      <main className="login-main">
        <div className="login-main-inner">
          <div className="login-mobile-brand">
            <span className="login-brand-mark"><Boxes size={21} strokeWidth={2} /></span>
            <strong>BaiParts</strong>
          </div>
          <div className="login-secure-label"><ShieldCheck size={16} /> Secure team access</div>
          <h1>Welcome back</h1>
          <p className="login-subtitle">Sign in to your Rendel Motorparts workspace.</p>

          <form className="login-card" onSubmit={handleSubmit}>
            <label>
              Username
              <span className="login-input-wrap">
                <UserRound size={18} aria-hidden="true" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                  required
                />
              </span>
            </label>

            <label>
              Password
              <span className="login-input-wrap">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  type={passwordVisible ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  aria-pressed={passwordVisible}
                >
                  {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight size={17} aria-hidden="true" />}
            </button>
            <p className="login-help">Need access? Contact your system administrator.</p>
          </form>
        </div>
      </main>
    </div>
  );
}