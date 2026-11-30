import React from 'react';

export default function MobileBottomNav({
  activeView,
  onSwitchView,
  ticketCount = 0,
  urgentCount = 0,
  onOpenMobileMenu
}) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah Ponsel Android">
      <button
        type="button"
        className={`mobile-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
        onClick={() => onSwitchView('dashboard')}
        aria-label="Buka Dashboard Monitoring Klien"
      >
        <div className="mobile-nav-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
          </svg>
          {urgentCount > 0 && <span className="mobile-nav-dot" title={`${urgentCount} Klien Darurat`} />}
        </div>
        <span className="mobile-nav-label">Dashboard</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activeView === 'tickets' ? 'active' : ''}`}
        onClick={() => onSwitchView('tickets')}
        aria-label="Buka Antrean Tiket WhatsApp CS"
      >
        <div className="mobile-nav-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          {ticketCount > 0 && (
            <span className="mobile-nav-badge">{ticketCount}</span>
          )}
        </div>
        <span className="mobile-nav-label">Tiket CS</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activeView === 'datascience' ? 'active' : ''}`}
        onClick={() => onSwitchView('datascience')}
        aria-label="Buka Analitik Layanan"
      >
        <div className="mobile-nav-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <span className="mobile-nav-label">Analitik</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-item ${activeView === 'sop' ? 'active' : ''}`}
        onClick={() => onSwitchView('sop')}
        aria-label="Buka SOP Remote & Panduan"
      >
        <div className="mobile-nav-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <span className="mobile-nav-label">SOP</span>
      </button>

      <button
        type="button"
        className="mobile-nav-item"
        onClick={onOpenMobileMenu}
        aria-label="Buka Menu Lengkap dan Pengaturan"
      >
        <div className="mobile-nav-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </div>
        <span className="mobile-nav-label">Menu</span>
      </button>
    </nav>
  );
}
