import { useState } from 'react';
import { makeAPIRequest } from '../utils/api';
import SignVisionMark from './SignVisionMark';

const PROFILE_OPTIONS = [
  { value: 'public_user', label: 'General Public', detail: 'Everyday live conversation' },
  { value: 'deaf_user', label: 'Deaf / Hard of Hearing', detail: 'Two-way signing & SOS tools' },
  { value: 'student', label: 'Student / Learner', detail: 'Sign reference & alphabet practice' },
  { value: 'teacher', label: 'Instructor / Teacher', detail: 'Classroom demonstrations' }
];

export default function AuthView({ onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regUserType, setRegUserType] = useState('public_user');
  const [showRegPw, setShowRegPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setErrorMsg('');
  };

  const validatePassword = (pwd) => {
    if (pwd.length < 8) return 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(pwd)) return 'Password must include an uppercase letter.';
    if (!/[a-z]/.test(pwd)) return 'Password must include a lowercase letter.';
    if (!/[0-9]/.test(pwd)) return 'Password must include a number.';
    return null;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    const cleanEmail = loginEmail.trim();
    if (!cleanEmail || !loginPassword) {
      setErrorMsg('Enter both email and password.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await makeAPIRequest('/api/auth/login', 'POST', {
        email: cleanEmail,
        password: loginPassword
      });
      localStorage.setItem('authToken', data.token);
      onLoginSuccess(data.user);
    } catch (err) {
      if (err.status === 401) {
        setErrorMsg('Incorrect email or password.');
      } else {
        setErrorMsg(err.message || "Can't sign in right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading) return;
    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Enter your full name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter a valid email address.');
      return;
    }
    const pwErr = validatePassword(regPassword);
    if (pwErr) {
      setErrorMsg(pwErr);
      return;
    }
    if (regPassword !== regConfirm) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const data = await makeAPIRequest('/api/auth/register', 'POST', {
        name: cleanName,
        email: cleanEmail,
        password: regPassword,
        user_type: regUserType
      });
      localStorage.setItem('authToken', data.token);
      onLoginSuccess(data.user);
    } catch (err) {
      setErrorMsg(err.message || 'Could not create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--bg-ink)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px'
      }}
    >
      <div style={{ width: '100%', maxWidth: '440px' }}>
        {/* Header with SignVision mark */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '26px' }}>
          <SignVisionMark size={54} />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              {mode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {mode === 'login' ? 'Sign in to continue with SignVision AI' : 'Create your SignVision AI profile'}
            </p>
          </div>
        </div>

        {/* Clean mode switcher */}
        <div className="sv-segmented" role="tablist" aria-label="Authentication mode" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`sv-segmented-btn ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`sv-segmented-btn ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create Account
          </button>
        </div>

        {errorMsg && (
          <div className="sv-alert-error" role="alert" style={{ marginBottom: '16px' }}>
            {errorMsg}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label className="sv-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className="sv-input"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="sv-label" htmlFor="login-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showLoginPw ? 'text' : 'password'}
                  className="sv-input"
                  style={{ paddingRight: '72px' }}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {showLoginPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button type="submit" className="sv-btn-primary" disabled={loading} style={{ width: '100%', minHeight: '48px', marginTop: '4px' }}>
              {loading ? 'Signing in...' : 'LOGIN'}
            </button>

            <p style={{ margin: '4px 0 0', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                style={{ background: 'none', border: 'none', color: 'var(--mint-primary)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
              >
                Create Account
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label className="sv-label" htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                className="sv-input"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Enter your full name"
                autoComplete="name"
              />
            </div>

            <div>
              <label className="sv-label" htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                className="sv-input"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <div>
              <label className="sv-label" htmlFor="reg-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-password"
                  type={showRegPw ? 'text' : 'password'}
                  className="sv-input"
                  style={{ paddingRight: '72px' }}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower, and number"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPw((v) => !v)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  {showRegPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label className="sv-label" htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type={showRegPw ? 'text' : 'password'}
                className="sv-input"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
              />
            </div>

            <fieldset style={{ border: 'none', margin: '2px 0 0', padding: 0 }}>
              <legend className="sv-label">Account Profile Type</legend>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {PROFILE_OPTIONS.map((opt) => {
                  const selected = regUserType === opt.value;
                  return (
                    <label
                      key={opt.value}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        minHeight: '46px',
                        padding: '9px 12px',
                        borderRadius: 'var(--radius-md)',
                        background: selected ? 'var(--mint-tint)' : 'var(--surface-slate)',
                        border: `1.5px solid ${selected ? 'var(--mint-primary)' : 'var(--border-slate)'}`,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <input
                          type="radio"
                          name="reg_user_type"
                          value={opt.value}
                          checked={selected}
                          onChange={() => setRegUserType(opt.value)}
                          style={{ accentColor: '#59F2BF' }}
                        />
                        <span style={{ fontWeight: selected ? 700 : 500, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                          {opt.label}
                        </span>
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{opt.detail}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <button type="submit" className="sv-btn-primary" disabled={loading} style={{ width: '100%', minHeight: '48px', marginTop: '4px' }}>
              {loading ? 'Creating account...' : 'CREATE ACCOUNT'}
            </button>

            <p style={{ margin: '4px 0 0', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                style={{ background: 'none', border: 'none', color: 'var(--mint-primary)', fontWeight: 700, cursor: 'pointer', padding: 0 }}
              >
                Login
              </button>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
