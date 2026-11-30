import React, { useState } from 'react';

export default function TicketsView({
  tickets = [],
  onSimulateTicket,
  onLaunchRemoteWithNotify,
  onResolveTicket,
  onOpenFollowUpModal,
  onShowToast
}) {
  const [resolvingTicketId, setResolvingTicketId] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionStatus, setResolutionStatus] = useState('Selesai');
  const [autoNotifyClient, setAutoNotifyClient] = useState(true);

  const handleStartResolve = (t) => {
    setResolvingTicketId(t.id);
    setResolutionStatus('Selesai');
    setResolutionNote('Kendala operasional / aktivasi berhasil diselesaikan oleh teknisi.');
  };

  const handleCancelResolve = () => {
    setResolvingTicketId(null);
    setResolutionNote('');
  };

  const handleConfirmResolve = (t) => {
    if (!resolutionNote.trim()) {
      if (onShowToast) onShowToast('Mohon masukkan catatan solusi masalah!');
      else alert('Mohon masukkan catatan solusi masalah!');
      return;
    }
    onResolveTicket({
      ticketId: t.id,
      clientId: t.clientId,
      clientName: t.clientName,
      phone: t.phone,
      status: resolutionStatus,
      note: resolutionNote.trim(),
      notifyWa: autoNotifyClient
    });
    setResolvingTicketId(null);
    setResolutionNote('');
  };

  return (
    <section id="view-tickets" className="view-pane active" aria-labelledby="headingTickets">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 id="headingTickets" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
            Pusat Antrean WhatsApp CS & Permohonan Remote
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Triage otomatis masalah pelanggan, ekstraksi ID UltraViewer, dan riwayat obrolan.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={onSimulateTicket} aria-label="Simulasikan tiket WhatsApp baru">
          <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Simulasi Tiket Masuk
        </button>
      </div>

      <div className="tickets-container">
        {tickets.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-lg)', color: 'var(--text-muted)' }}>
            <svg style={{ width: 36, height: 36, margin: '0 auto 0.5rem', opacity: 0.5 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            <p style={{ fontWeight: 700 }}>Semua tiket WhatsApp telah terselesaikan</p>
          </div>
        ) : (
          tickets.map((t, idx) => {
            const conv = t.conversationLog || [];
            const isResolving = resolvingTicketId === t.id;

            return (
              <div key={t.id || idx} className="ticket-card">
                <div className="ticket-header">
                  <div>
                    <span className="ticket-intent-badge">
                      {t.category || 'Bantuan Operasional'}
                    </span>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '0.4rem', color: 'var(--text-main)' }}>
                      {t.clientName || 'Pelanggan WhatsApp'}
                    </h3>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      ID Tiket: <span className="mono-code">{t.id || 'TK-001'}</span> &bull; Telepon: <span className="mono-code">{t.phone || '-'}</span>
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="status-pill" style={{ fontWeight: 700, color: t.status === 'Selesai' ? 'var(--color-success)' : 'var(--color-emergency)' }}>
                      {t.status || 'Siap Remote'}
                    </span>

                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => onOpenFollowUpModal({ name: t.clientName, pic: t.pic || t.clientName, phone: t.phone, product: t.product || 'Zahir Accounting 6' })}
                      title="Kirim template WhatsApp resmi"
                      aria-label={`Kirim pesan WA ke ${t.clientName}`}
                      style={{ color: '#047857', borderColor: 'rgba(4, 120, 87, 0.3)' }}
                    >
                      💬 WA
                    </button>

                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => onLaunchRemoteWithNotify({
                        clientName: t.clientName,
                        pic: t.pic || t.clientName,
                        phone: t.phone,
                        ultraviewerId: t.ultraviewerId,
                        ultraviewerPass: t.ultraviewerPass,
                        notifyClient: true
                      })}
                      aria-label={`Launch UltraViewer untuk ${t.clientName}`}
                      title="Launch UltraViewer & Otomatis Kirim Notif Terhubung ke Klien"
                    >
                      <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      Remote & Notif
                    </button>

                    {t.status !== 'Selesai' && (
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => handleStartResolve(t)}
                        style={{ color: 'var(--color-success)', borderColor: 'var(--color-success-border)' }}
                      >
                        ✓ Selesaikan
                      </button>
                    )}
                  </div>
                </div>

                {isResolving && (
                  <div style={{ backgroundColor: 'var(--bg-surface-subtle)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--zahir-red-border)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--zahir-red)' }}>
                      📝 Form Penutupan Tiket & Laporan Selesai ke Klien
                    </div>
                    <div className="ticket-resolve-grid">
                      <div>
                        <label htmlFor="ticketResolveStatus" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Status Tiket:</label>
                        <select
                          id="ticketResolveStatus"
                          className="select-input"
                          style={{ width: '100%', height: 34, fontSize: '0.8rem', marginTop: '0.2rem' }}
                          value={resolutionStatus}
                          onChange={(e) => setResolutionStatus(e.target.value)}
                        >
                          <option value="Selesai">✅ Selesai (Kendala Teratasi)</option>
                          <option value="Pending">⚠️ Pending (Kendala Eksternal)</option>
                          <option value="Dibatalkan">❌ Dibatalkan</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="ticketResolveNote" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Catatan Solusi:</label>
                        <input
                          id="ticketResolveNote"
                          type="text"
                          className="form-input"
                          style={{ height: 34, fontSize: '0.8rem', marginTop: '0.2rem' }}
                          value={resolutionNote}
                          onChange={(e) => setResolutionNote(e.target.value)}
                          placeholder="Ketik catatan penanganan teknisi..."
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={autoNotifyClient}
                          onChange={(e) => setAutoNotifyClient(e.target.checked)}
                        />
                        Kirim notifikasi penutupan resmi ke WhatsApp klien ({t.phone || '-'})
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-outline btn-sm" onClick={handleCancelResolve}>
                          Batal
                        </button>
                        <button className="btn btn-primary btn-sm" onClick={() => handleConfirmResolve(t)}>
                          Simpan & Kirim
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  <strong>Ringkasan Masalah:</strong> {t.resolution || t.summary || 'Klien membutuhkan bantuan teknis.'}
                </div>

                {t.ultraviewerId && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'var(--bg-surface-subtle)', padding: '0.6rem 0.9rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-base)', fontSize: '0.82rem' }}>
                    <span>ID UltraViewer: <strong className="mono-code">{t.ultraviewerId}</strong></span>
                    <span>Password: <strong className="mono-code">{t.ultraviewerPass || '-'}</strong></span>
                  </div>
                )}

                <div className="chat-bubble-stream">
                  {conv.length > 0 ? (
                    conv.map((m, mIdx) => (
                      <div key={mIdx} className={`chat-bubble ${m.sender === 'client' ? 'client' : 'agent'}`}>
                        <div>{m.text || ''}</div>
                        <div className="bubble-time">{m.time || ''}</div>
                      </div>
                    ))
                  ) : (
                    <em style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Obrolan masuk via webhook WhatsApp</em>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
