import React from 'react';

export default function TriageBanner({ tickets = [], onOpenTickets, onQuickRemote }) {
  const count = tickets.length;
  return (
    <div className="triage-alert-bar">
      <div className="triage-alert-content">
        <div className="triage-pulse-icon">
          <svg style={{ width: 22, height: 22 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
        </div>
        <div className="triage-alert-text">
          <h2>Antrean Bantuan Teknis Masuk ({count} Tiket WhatsApp)</h2>
          <p>Ada permohonan remote aktivasi ulang dan kendala database memerlukan tindakan teknisi.</p>
        </div>
      </div>
      <div className="triage-actions">
        <button className="btn btn-outline btn-sm" onClick={onOpenTickets} aria-label="Buka antrean tiket WhatsApp CS">
          Buka Antrean Tiket
        </button>
        <button className="btn btn-primary btn-sm" onClick={onQuickRemote} aria-label="1-Klik jalankan UltraViewer untuk tiket terbaru">
          <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          1-Klik UltraViewer
        </button>
      </div>
    </div>
  );
}
