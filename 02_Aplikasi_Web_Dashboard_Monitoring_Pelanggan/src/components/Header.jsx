import React from 'react';

export default function Header({
  searchQuery,
  onSearchChange,
  onExportCsv,
  onResetOriginal,
  onOpenAddModal,
  currentUser,
  onLogout,
  onRefreshData,
  isSyncing = false,
  notifMuted = false,
  onToggleNotifMute,
  onToggleMobileSidebar
}) {
  return (
    <header className="app-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: 0 }}>
        {onToggleMobileSidebar && (
          <button
            type="button"
            className="mobile-hamburger-btn"
            onClick={onToggleMobileSidebar}
            aria-label="Buka menu navigasi"
            title="Buka menu"
          >
            <svg style={{ width: 20, height: 20 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}

        <div className="header-search">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <label htmlFor="globalSearchInput" className="sr-only">Cari Data Klien</label>
          <input
            type="text"
            id="globalSearchInput"
            placeholder="Cari PT, no. seri, PIC, telepon... (/)"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Pencarian cepat klien, nomor seri, atau dongle ID"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              style={{ position: 'absolute', right: '2rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.85rem' }}
              title="Hapus pencarian"
              aria-label="Hapus kata kunci pencarian"
            >
              ✕
            </button>
          ) : null}
          <span className="kbd-shortcut">/</span>
        </div>
      </div>

      <div className="header-actions">
        {onToggleNotifMute && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={onToggleNotifMute}
            title={notifMuted ? 'Notifikasi tiket baru MATI (klik untuk menyalakan)' : 'Notifikasi tiket baru ON (chime + judul tab berkedip)'}
            aria-label={notifMuted ? 'Nyalakan notifikasi tiket baru' : 'Matikan notifikasi tiket baru'}
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', opacity: notifMuted ? 0.55 : 1 }}
          >
            <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {notifMuted ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1h6z" />
              )}
            </svg>
            <span className="hide-on-mobile">{notifMuted ? 'Mute' : 'Notif'}</span>
          </button>
        )}

        {onRefreshData && (
          <button
            className="btn btn-outline btn-sm header-sync-btn"
            onClick={onRefreshData}
            title="Sinkronkan data klien & tiket terbaru langsung dari server"
            aria-label="Sinkronkan data terbaru"
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isSyncing ? 'var(--zahir-red)' : 'var(--text-main)' }}
          >
            <svg
              style={{ width: 14, height: 14, transform: isSyncing ? 'rotate(180deg)' : 'none', transition: 'transform 0.5s' }}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="hide-on-mobile">{isSyncing ? 'Sync...' : 'Sync'}</span>
          </button>
        )}

        <div className="status-pill hide-on-mobile" title="Server portal aktif (berjalan di port 8080)">
          <span className="status-dot"></span>
          <span>Live</span>
        </div>
        <button className="btn btn-outline btn-sm hide-on-mobile" onClick={onExportCsv} aria-label="Ekspor seluruh data klien ke format CSV">
          <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Ekspor CSV
        </button>
        <button className="btn btn-outline btn-sm hide-on-mobile" onClick={onResetOriginal} aria-label="Kembalikan seluruh database ke stelan original">
          <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset Data Awal
        </button>
        <button className="btn btn-primary btn-sm header-add-btn" onClick={onOpenAddModal} aria-label="Buka formulir pendaftaran klien baru">
          <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span className="hide-on-mobile">Tambah Klien</span>
          <span className="show-on-mobile">Tambah</span>
        </button>

        {currentUser && (
          <button
            className="btn btn-outline btn-sm hide-on-mobile"
            onClick={onLogout}
            style={{ color: 'var(--color-emergency)', borderColor: 'rgba(220, 38, 38, 0.3)' }}
            title="Keluar dari sesi portal"
            aria-label="Logout dari sesi akun"
          >
            <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Keluar
          </button>
        )}
      </div>
    </header>
  );
}
