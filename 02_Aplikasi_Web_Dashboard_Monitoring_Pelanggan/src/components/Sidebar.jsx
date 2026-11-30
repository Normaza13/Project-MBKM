import React from 'react';

export default function Sidebar({
  activeView,
  onSwitchView,
  onQuickFilterStatus,
  counts = {},
  theme,
  onToggleTheme,
  currentUser,
  onLogout,
  onOpenChangePassword,
  isOpenMobile = false,
  onCloseMobile,
  onOpenAddModal,
  onExportCsv,
  onResetOriginal,
  onOpenImportCsv
}) {
  const handleNav = (v) => {
    onSwitchView(v);
    if (onCloseMobile) onCloseMobile();
  };

  const handleFilter = (s) => {
    onQuickFilterStatus(s);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {isOpenMobile && (
        <div
          className="mobile-sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`app-sidebar ${isOpenMobile ? 'mobile-open' : ''}`} aria-label="Navigasi Utama">
        <div className="sidebar-brand">
          <div className="brand-logo-wrap">Z</div>
          <div className="brand-text">
            <h1>Zahir Portal</h1>
            <p>Operations & Renewal</p>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              className="mobile-sidebar-close-btn"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              title="Tutup menu"
            >
              ✕
            </button>
          )}
        </div>

        <nav className="sidebar-menu" aria-label="Menu Aplikasi">
          <div className="menu-section-label">Monitoring Utama</div>
          <button
            className={`nav-link ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => handleNav('dashboard')}
            aria-label="Buka Dashboard Monitoring"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span>Dashboard Monitoring</span>
            <span className="nav-badge">{counts.total || 0}</span>
          </button>

          <button
            className="nav-link"
            onClick={() => handleFilter('urgent')}
            aria-label="Lihat Klien Darurat jatuh tempo dalam 7 hari"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>Darurat (≤ 7 Hari)</span>
            <span className="nav-badge badge-red">{counts.urgent || 0}</span>
          </button>

          <button
            className="nav-link"
            onClick={() => handleFilter('warning')}
            aria-label="Lihat Klien Segera Habis jatuh tempo dalam 30 hari"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Segera Habis (≤ 30d)</span>
            <span className="nav-badge badge-amber">{counts.warning || 0}</span>
          </button>

          <button
            className="nav-link"
            onClick={() => handleFilter('expired')}
            aria-label="Lihat Klien dengan Customer Care Expired"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
            <span>Lisensi Expired</span>
            <span className="nav-badge">{counts.expired || 0}</span>
          </button>

          <div className="menu-section-label">Analitik &amp; Layanan</div>
          <button
            className={`nav-link ${activeView === 'datascience' ? 'active' : ''}`}
            onClick={() => handleNav('datascience')}
            aria-label="Buka Analitik dan Prioritas Layanan"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <span>Analitik Layanan</span>
            <span className="nav-badge" style={{ backgroundColor: 'var(--color-purple-bg)', color: 'var(--color-purple)', fontWeight: 800 }}>ATURAN</span>
          </button>

          <div className="menu-section-label">Analisis &amp; Customer Service</div>
          <button
            className={`nav-link ${activeView === 'analytics' ? 'active' : ''}`}
            onClick={() => handleNav('analytics')}
            aria-label="Buka Analisis Kendala CS Visual"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span>Analisis Kendala CS</span>
            <span className="nav-badge badge-info">Visual</span>
          </button>

          <button
            className={`nav-link ${activeView === 'tickets' ? 'active' : ''}`}
            onClick={() => handleNav('tickets')}
            aria-label="Buka Tiket Masuk WhatsApp CS"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <span>Tiket Masuk WA CS</span>
            <span className="nav-badge badge-red">{counts.tickets || 0}</span>
          </button>

          <button
            className={`nav-link ${activeView === 'sop' ? 'active' : ''}`}
            onClick={() => handleNav('sop')}
            aria-label="Buka SOP Remote & Panduan"
          >
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>SOP Remote & Panduan</span>
          </button>

          <div className="menu-section-label">Aksi Cepat &amp; Alat</div>
          {onOpenAddModal && (
            <button
              className="nav-link"
              style={{ color: 'var(--zahir-red)', fontWeight: 700 }}
              onClick={() => {
                onOpenAddModal();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Tambah Klien Baru"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              <span>Tambah Klien Baru</span>
            </button>
          )}

          {onExportCsv && (
            <button
              className="nav-link"
              onClick={() => {
                onExportCsv();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Ekspor seluruh data klien ke CSV"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>Ekspor CSV</span>
            </button>
          )}

          {onOpenImportCsv && currentUser?.role === 'admin' && (
            <button
              className="nav-link"
              onClick={() => {
                onOpenImportCsv();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Import data klien dari file CSV (khusus admin)"
              title="Khusus admin"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span>Import CSV</span>
            </button>
          )}

          {onResetOriginal && (
            <button
              className="nav-link"
              onClick={() => {
                onResetOriginal();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Kembalikan database ke stelan original"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Reset Data Awal</span>
            </button>
          )}

          {onOpenChangePassword && currentUser && (
            <button
              className="nav-link"
              onClick={() => {
                onOpenChangePassword();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Ganti kata sandi akun"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
              <span>Ganti Kata Sandi</span>
            </button>
          )}

          {currentUser && (
            <button
              className="nav-link"
              style={{ color: 'var(--color-emergency)' }}
              onClick={() => {
                if (onLogout) onLogout();
                if (onCloseMobile) onCloseMobile();
              }}
              aria-label="Keluar dari akun"
            >
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Keluar Akun (Logout)</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-strip">
            <div className="user-avatar">
              {currentUser?.name ? currentUser.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() : 'ZH'}
            </div>
            <div className="user-info">
              <div className="user-name">{currentUser?.name || 'Indra Maulana'}</div>
              <div className="user-role">
                {currentUser?.role === 'admin' ? 'Admin — Akses Penuh' : 'CS — Akses Standar'}
              </div>
            </div>
          </div>
          <button
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label="Ganti mode tampilan antara tema terang dan gelap"
          >
            <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
