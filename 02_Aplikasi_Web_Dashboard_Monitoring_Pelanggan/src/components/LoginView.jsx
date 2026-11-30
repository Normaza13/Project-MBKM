import React, { useState } from 'react';

// ponytail: Local authentication state with persona selector for evaluation.
// Upgrade to WebAuthn / enterprise IdP (OIDC/SAML) when centralized SSO is required.
export default function LoginView({ onLoginSuccess, theme, onToggleTheme }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Mohon lengkapi username dan kata sandi.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      await onLoginSuccess(username.trim(), password);
    } catch (err) {
      setErrorMsg(err.message || 'Username atau kata sandi tidak cocok.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {/* Precision Ambient Laser Backdrop */}
      <div className="auth-ambient-glow" aria-hidden="true" />
      <div className="auth-grid-overlay" aria-hidden="true" />

      {/* Left Column: World-Class Zahir Enterprise Showcase */}
      <div className="auth-hero">
        <div className="auth-hero-glow-beam" aria-hidden="true" />
        <div className="auth-hero-content">
          {/* Brand Identification Badge */}
          <div className="auth-brand-badge">
            <div className="auth-brand-logo">
              <svg viewBox="0 0 40 40" fill="none" className="auth-logo-svg" aria-label="Zahir Logo">
                <rect width="40" height="40" rx="10" fill="url(#zahir-logo-grad)" />
                <path
                  d="M9 9H31V14.2L17.8 25.8H31V31H9V25.8L22.2 14.2H9V9Z"
                  fill="#ffffff"
                />
                <defs>
                  <linearGradient id="zahir-logo-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#E01A38" />
                    <stop offset="1" stopColor="#9E0820" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="auth-brand-text">
              <span className="auth-brand-title">ZAHIR ACCOUNTING</span>
              <span className="auth-brand-sub">SURABAYA REGIONAL OFFICE</span>
            </div>
          </div>

          {/* Value Proposition Headline */}
          <div className="auth-hero-copy">
            <div className="auth-kicker">
              <span className="auth-kicker-dot" />
              <span>PORTAL LAYANAN RESMI</span>
            </div>
            <h1 className="auth-headline">
              Enterprise License &amp; <br />
              <span className="auth-headline-gradient">Support Gateway</span>
            </h1>
            <p className="auth-description">
              Pusat kendali operasional lisensi dan gerbang layanan pelanggan representatif resmi Zahir Accounting Surabaya. Silakan masuk untuk mengakses sistem.
            </p>
          </div>

          {/* Architectural Telemetry HUD */}
          <div className="auth-telemetry-card">
            <div className="auth-telemetry-header">
              <div className="auth-telemetry-status">
                <span className="auth-live-beacon" />
                <span className="auth-telemetry-status-text">REGIONAL SURABAYA &bull; AKTIF</span>
              </div>
              <span className="auth-telemetry-port">STATUS: NORMAL</span>
            </div>

            <div className="auth-telemetry-metrics">
              <div className="auth-metric-item">
                <span className="auth-metric-value">99.9%</span>
                <span className="auth-metric-label">Target Ketersediaan</span>
              </div>
              <div className="auth-metric-divider" />
              <div className="auth-metric-item">
                <span className="auth-metric-value">Dedicated</span>
                <span className="auth-metric-label">Dukungan Regional</span>
              </div>
              <div className="auth-metric-divider" />
              <div className="auth-metric-item">
                <span className="auth-metric-value">Terkunci</span>
                <span className="auth-metric-label">Keamanan Sesi</span>
              </div>
            </div>

            <div className="auth-telemetry-footer">
              <svg className="auth-telemetry-lock-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M4.5 7V4.5C4.5 2.567 6.067 1 8 1C9.933 1 11.5 2.567 11.5 4.5V7M3 7H13C13.5523 7 14 7.44772 14 8V13.5C14 14.0523 13.5523 14.5 13 14.5H3C2.44772 14.5 2 14.0523 2 13.5V8C2 7.44772 2.44772 7 3 7Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Enkripsi End-to-End TLS 1.3 &bull; Akses Terbatas Khusus Personel Resmi</span>
            </div>
          </div>

          {/* Micro Footer */}
          <div className="auth-hero-footnote">
            <span>PT Zahir Internasional &bull; Kantor Representatif Surabaya</span>
          </div>
        </div>
      </div>

      {/* Right Column: Sleek Floating Monolith Form */}
      <div className="auth-form-side">
        {/* Top Floating Controls */}
        <div className="auth-top-nav">
          <button
            type="button"
            className="auth-theme-btn"
            onClick={onToggleTheme}
            aria-label="Ganti mode tampilan"
            title={theme === 'dark' ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
          >
            {theme === 'dark' ? (
              <>
                <svg className="auth-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                    d="M10 3v1.5M10 15.5V17M3 10h1.5M15.5 10H17M5.05 5.05l1.06 1.06M13.89 13.89l1.06 1.06M5.05 14.95l1.06-1.06M13.89 6.11l1.06-1.06M13 10a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span>Light</span>
              </>
            ) : (
              <>
                <svg className="auth-nav-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                    d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"
                  />
                </svg>
                <span>Dark</span>
              </>
            )}
          </button>
        </div>

        {/* Central Luxury Auth Card */}
        <div className="auth-card">
          <div className="auth-card-highlight" aria-hidden="true" />

          <div className="auth-card-header">
            <div className="auth-security-tag">
              <svg className="auth-tag-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  d="M8 1.5l5.5 2.5v4.5c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7V4l5.5-2.5z"
                />
              </svg>
              <span>AKSES SISTEM</span>
            </div>
            <h2 className="auth-card-title">Masuk ke Sistem</h2>
            <p className="auth-card-subtitle">
              Masukkan username dan kata sandi akun Anda untuk melanjutkan.
            </p>
          </div>

          {/* High-Impact Error Callout */}
          {errorMsg && (
            <div className="auth-error-banner" role="alert" aria-live="polite">
              <svg className="auth-error-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor">
                <circle cx="10" cy="10" r="8" strokeWidth="1.75" />
                <path d="M10 6.5v4M10 13.5h.01" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {/* Username Input */}
            <div className="auth-field-group">
              <label className="auth-label" htmlFor="usernameInput">
                Username Akun
              </label>
              <div className="auth-input-wrapper">
                <span className="auth-field-icon" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.7"
                      d="M10 10a4 4 0 100-8 4 4 0 000 8zM3.5 17.5a6.5 6.5 0 0113 0"
                    />
                  </svg>
                </span>
                <input
                  id="usernameInput"
                  type="text"
                  className="auth-input"
                  placeholder="Masukkan username akun"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isLoading}
                  required
                  autoFocus
                  autoComplete="username"
                  spellCheck="false"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="auth-field-group">
              <div className="auth-label-row">
                <label className="auth-label" htmlFor="passwordInput">
                  Kata Sandi
                </label>
                <span
                  className="auth-link-hint"
                  title="Hubungi Administrator TI Surabaya jika lupa kata sandi"
                >
                  Bantuan sandi?
                </span>
              </div>
              <div className="auth-input-wrapper">
                <span className="auth-field-icon" aria-hidden="true">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor">
                    <rect x="4" y="8" width="12" height="9" rx="2" strokeWidth="1.7" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" d="M7 8V5.5a3 3 0 016 0V8" />
                  </svg>
                </span>
                <input
                  id="passwordInput"
                  type={showPassword ? 'text' : 'password'}
                  className="auth-input"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="auth-eye-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  tabIndex="-1"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.6"
                        d="M3 3l14 14M8.7 8.7a2.5 2.5 0 003.54 3.54M10 5c3.8 0 7 3.5 8 5-.43.64-1.2 1.62-2.26 2.5M4.26 7.5A9.97 9.97 0 002 10c1.2 2 4.4 5 8 5 1.4 0 2.7-.45 3.84-1.22"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.6"
                        d="M2 10s3.5-5.5 8-5.5 8 5.5 8 5.5-3.5 5.5-8 5.5-8-5.5-8-5.5z"
                      />
                      <circle cx="10" cy="10" r="2.5" strokeWidth="1.6" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Precision Laser Action Button */}
            <button
              type="submit"
              className="auth-submit-laser-btn"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="auth-btn-loading">
                  <span className="auth-btn-spinner" aria-hidden="true" />
                  <span>Memverifikasi Kredensial...</span>
                </div>
              ) : (
                <>
                  <span>Masuk ke Dashboard</span>
                  <svg className="auth-btn-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M3.5 8h9M9 4.5l3.5 3.5L9 11.5"
                    />
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="auth-card-footer">
            <svg className="auth-footer-shield" viewBox="0 0 14 14" fill="none" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.2"
                d="M7 1.5L2 3.5v3.5c0 3 2.5 5 5 5.5 2.5-.5 5-2.5 5-5.5V3.5L7 1.5z"
              />
            </svg>
            <span>Sistem Operasional Terintegrasi &bull; PT Zahir Internasional Surabaya</span>
          </div>
        </div>
      </div>
    </div>
  );
}
