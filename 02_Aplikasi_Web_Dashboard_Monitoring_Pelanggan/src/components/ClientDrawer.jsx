import React, { useState, useEffect } from 'react';
import { enrichClientWithDs, getCcCountdown, getContractFee } from '../services/dataScience.js';
import { fetchClientFaktur } from '../services/api.js';

export default function ClientDrawer({
  client,
  tickets = [],
  isOpen,
  onClose,
  onClearPhone,
  onResetClient,
  onEditClient,
  onLaunchRemoteWithNotify,
  onSaveServiceNote,
  onOpenFollowUpModal,
  onShowToast
}) {
  const [serviceStatus, setServiceStatus] = useState('Selesai');
  const [serviceNote, setServiceNote] = useState('');
  const [autoNotifyWa, setAutoNotifyWa] = useState(true);
  const [notifyOnConnect, setNotifyOnConnect] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fakturData, setFakturData] = useState(null);
  const [fakturLoading, setFakturLoading] = useState(false);

  useEffect(() => {
    setFakturData(null);
    if (!isOpen || !client?.id) return;
    setFakturLoading(true);
    let alive = true;
    fetchClientFaktur(client.id)
      .then((d) => { if (alive) setFakturData(d); })
      .catch(() => { if (alive) setFakturData({ available: false, error: true }); })
      .finally(() => { if (alive) setFakturLoading(false); });
    return () => { alive = false; };
  }, [isOpen, client?.id]);

  if (!client) return null;

  const ds = enrichClientWithDs(client, tickets);
  const isRemoteEligible = ['safe', 'warning', 'urgent'].includes(ds.urgency.level);
  const ccCountdown = getCcCountdown(client);
  const modules = client.modules || ['Buku Kas & Bank', 'Buku Besar Otomatis'];

  const handleSaveResolution = async () => {
    if (!serviceNote.trim()) {
      if (onShowToast) onShowToast('Mohon isi catatan penanganan teknisi terlebih dahulu!');
      else alert('Mohon isi catatan penanganan teknisi terlebih dahulu!');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveServiceNote({
        clientId: client.id,
        clientName: client.name,
        pic: client.pic,
        phone: client.phone,
        status: serviceStatus,
        note: serviceNote.trim(),
        notifyWa: autoNotifyWa
      });
      setServiceNote('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLaunchClick = () => {
    onLaunchRemoteWithNotify({
      clientName: client.name,
      pic: client.pic,
      phone: client.phone,
      ultraviewerId: client.ultraviewerId,
      ultraviewerPass: client.ultraviewerPass,
      notifyClient: notifyOnConnect
    });
  };

  return (
    <>
      <div
        className={`drawer-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`slide-drawer ${isOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawerClientName"
      >
        <div className="drawer-header">
          <div className="drawer-title-group">
            <h2 id="drawerClientName">{client.name || 'PT Nama Klien'}</h2>
            <p>{client.industry || 'Klien Bisnis & Usaha (Zahir Surabaya)'}</p>
          </div>
          <button className="btn btn-outline btn-icon" onClick={onClose} aria-label="Tutup panel rincian klien">
            <svg style={{ width: 18, height: 18 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          {/* Status Remote Alert */}
          <div
            className="triage-alert-bar"
            style={{
              padding: '0.85rem 1.15rem',
              borderColor: isRemoteEligible ? 'var(--zahir-red-border)' : 'var(--color-emergency-border)',
              flexDirection: isRemoteEligible ? 'row' : 'column',
              alignItems: isRemoteEligible ? 'center' : 'flex-start',
              gap: isRemoteEligible ? '1.25rem' : '0.4rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              {isRemoteEligible ? (
                <>
                  <svg style={{ width: 20, height: 20, color: 'var(--color-success)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Customer Care Aktif: Klien Berhak Layanan Remote Gratis
                  </span>
                </>
              ) : (
                <>
                  <svg style={{ width: 20, height: 20, color: 'var(--color-emergency)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-emergency)' }}>
                    {ds.urgency.level === 'unknown' ? 'Status Customer Care Perlu Diverifikasi' : 'Customer Care Non-Aktif: Remote Service Ditolak Sesuai SOP'}
                  </span>
                </>
              )}
            </div>
            {!isRemoteEligible && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                {ds.urgency.level === 'unknown' ? 'Periksa status dan tanggal berakhir Customer Care sebelum membuka layanan remote.' : 'Perpanjang Customer Care untuk membuka kembali hak remote service.'}
              </span>
            )}
          </div>

          {/* Form Penyelesaian Sesi & Update Status ke WhatsApp */}
          <div
            className="drawer-section"
            style={{
              border: '1px solid var(--border-base)',
              backgroundColor: 'var(--bg-surface)',
              boxShadow: 'var(--shadow-xs)'
            }}
          >
            <div className="section-heading" style={{ color: 'var(--text-muted)' }}>
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Update Penyelesaian Servis & Notifikasi Klien
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div className="form-row-2col" style={{ gap: '0.75rem' }}>
                <div>
                  <label htmlFor="serviceStatusSelect" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Status Penanganan:</label>
                  <select
                    id="serviceStatusSelect"
                    className="select-input"
                    style={{ width: '100%', height: 34, fontSize: '0.8rem', marginTop: '0.2rem' }}
                    value={serviceStatus}
                    onChange={(e) => setServiceStatus(e.target.value)}
                  >
                    <option value="Selesai">✅ Selesai (Kendala Teratasi)</option>
                    <option value="Pending">⚠️ Pending (Kendala Eksternal)</option>
                    <option value="Dibatalkan">❌ Dibatalkan / Terputus</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Nomor Tujuan WA:</label>
                  <div className="mono-code" style={{ height: 34, display: 'flex', alignItems: 'center', marginTop: '0.2rem', fontSize: '0.78rem' }}>
                    {client.phone && client.phone !== '-' ? client.phone : 'Tanpa No. HP'}
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="serviceNoteInput" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>Catatan Solusi / Riwayat Servis:</label>
                <input
                  id="serviceNoteInput"
                  type="text"
                  className="form-input"
                  style={{ height: 36, fontSize: '0.82rem', marginTop: '0.2rem' }}
                  placeholder="Contoh: Aktivasi ulang dongle HASP sukses setelah instal driver Sentinel..."
                  value={serviceNote}
                  onChange={(e) => setServiceNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                <input
                  type="checkbox"
                  id="chkAutoNotifyDrawer"
                  checked={autoNotifyWa}
                  onChange={(e) => setAutoNotifyWa(e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                <label htmlFor="chkAutoNotifyDrawer" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}>
                  Otomatis kirim pesan penutupan resmi ke WhatsApp klien ({client.phone && client.phone !== '-' ? client.phone : 'Nomor Belum Ada'})
                </label>
              </div>

              <button
                className="btn btn-outline btn-sm"
                style={{ marginTop: '0.25rem', color: 'var(--color-success)', borderColor: 'var(--color-success-border)' }}
                onClick={handleSaveResolution}
                disabled={isSaving}
              >
                {isSaving ? 'Menyimpan & Mengirim...' : 'Simpan & Kirim Laporan ke Klien'}
              </button>
            </div>
          </div>

          {/* Data Science & Churn Risk Insights */}
          <div className="drawer-section">
            <div className="section-heading" style={{ color: 'var(--color-purple)' }}>
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Prioritas & Segmen Layanan
            </div>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Skor Prioritas Layanan</span>
                <span
                  className="detail-val"
                  style={{ color: ds.riskPct >= 50 ? 'var(--color-emergency)' : 'var(--color-success)' }}
                >
                  {ds.riskPct === null ? 'Belum terverifikasi' : `${ds.riskPct}/100 (${ds.riskPct >= 50 ? 'Tinggi' : 'Rendah'})`}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Matriks 4-Kuadran</span>
                <span className="detail-val" style={{ fontSize: '0.82rem' }}>{ds.quadrant || 'Belum terpetakan'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Skor Layanan / Modul / Nilai</span>
                <span className="detail-val mono-code" style={{ fontSize: '0.76rem' }}>
                  L:{ds.rScore || '—'} &bull; Modul:{ds.fScore} &bull; Nilai:{ds.mScore || '—'}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Segmen Berbasis Aturan</span>
                <div>
                  <span className={`badge-rfm ${ds.segmentClass}`}>
                    {ds.segment}
                  </span>
                </div>
              </div>
            </div>
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
                background: 'var(--bg-surface)',
                padding: '0.5rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-base)',
                marginTop: '0.25rem'
              }}
            >
              <strong>💡 Rekomendasi Cross-Sell:</strong> Klien ini potensial ditawarkan <em>{ds.nextModRec}</em>.
            </div>
          </div>

          {/* License Core Data */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Data Lisensi & Kunci
            </div>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Produk Zahir</span>
                <span className="detail-val">{client.product || '-'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Tipe Kunci Proteksi</span>
                <span className="detail-val">{client.type || '-'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Nomor Seri (Serial)</span>
                <span className="detail-val mono-code">{client.serial || '-'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">ID Dongle Hardware</span>
                <span className="detail-val mono-code">{client.dongle || client.dongleId || '-'}</span>
              </div>
            </div>
          </div>

          {/* Rincian Seluruh Produk & Lisensi Terdaftar */}
          <div className="drawer-section">
            <div className="section-heading" style={{ color: 'var(--zahir-red)' }}>
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              Portofolio Produk & Lisensi Terdaftar ({client.csv_items?.length || 1} Item)
            </div>
            {client.csv_items && client.csv_items.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {client.csv_items.map((it, itIdx) => (
                  <div
                    key={itIdx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.6rem 0.8rem',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-base)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.8rem'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                        {it.produk}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                        Kategori: <span style={{ fontWeight: 600 }}>{it.kategori}</span>
                        {it.halaman && ` • Hal. ${it.halaman}`}
                        {it.baris && ` Baris ${it.baris}`}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span className="badge-rfm" style={{ backgroundColor: 'var(--bg-surface-subtle)', color: 'var(--text-secondary)', border: '1px solid var(--border-base)', fontWeight: 700 }}>
                        Qty: {it.qty} {it.unit || 'Unit'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                1 Lisensi Paket Terpasang: {client.product}
              </p>
            )}
          </div>

          {/* Customer Care & Expiry */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Masa Layanan Customer Care
            </div>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Status Customer Care</span>
                <span className="detail-val">{ds.urgency.label}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Jatuh Tempo Customer Care</span>
                <span className="detail-val">{client.customerCareExpiry || '-'}</span>
                {ccCountdown && (
                  <span className={`cc-countdown cc-cd-${ccCountdown.days < 0 ? 'overdue' : ccCountdown.days <= 7 ? 'critical' : ccCountdown.days <= 30 ? 'warning' : 'safe'}`}>
                    {ccCountdown.days < 0
                      ? `Lewat ${Math.abs(ccCountdown.days)} hari`
                      : `${ccCountdown.max ? 'Sisa maks. ' : ccCountdown.approx ? '± Sisa ' : 'Sisa '}${ccCountdown.days} hari`}
                  </span>
                )}
              </div>
              <div className="detail-item">
                <span className="detail-label">Jatuh Tempo Lisensi</span>
                <span className="detail-val">{client.expiry || '-'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Biaya Kontrak / Renewal</span>
                <span className="detail-val">
                  {getContractFee(client.fee) === null ? 'Belum tersedia' : `Rp ${getContractFee(client.fee).toLocaleString('id-ID')}`}
                </span>
              </div>
            </div>
          </div>

          {/* Contact & PIC */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Kontak Penanggung Jawab (PIC)
            </div>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Nama PIC</span>
                <span className="detail-val">{client.pic || '-'}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Nomor WhatsApp / Telepon</span>
                <span className="detail-val mono-code">{client.phone || '-'}</span>
              </div>
            </div>
            <div style={{ marginTop: '0.5rem' }}>
              <button
                className="btn btn-outline btn-sm"
                style={{ width: '100%', borderColor: 'var(--color-success-border)', color: 'var(--color-success)' }}
                onClick={() => onOpenFollowUpModal(client)}
              >
                <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                Buka Generator Template Follow-up WhatsApp
              </button>
            </div>
          </div>

          {/* Installed Modules */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              Fitur & Modul Tambahan Aktif
            </div>
            <div className="module-tag-list">
              {modules.map((m, idx) => (
                <span key={idx} className="module-tag">{m}</span>
              ))}
            </div>
          </div>

          {/* Riwayat Pembelian (Faktur Asli dari OCR) */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Riwayat Pembelian (Faktur Asli)
              {fakturData?.available && fakturData.total_faktur > 0 && (
                <span className="chart-badge-tag" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>
                  {fakturData.match_method === 'hp' ? 'via HP' : fakturData.match_method === 'nama' ? 'via Nama' : 'via Nama Mirip'}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {fakturLoading && <div className="skeleton-bar" style={{ width: '80%' }} />}
              {!fakturLoading && fakturData && !fakturData.available && (
                <em>Data faktur tidak tersedia (SSD tidak terpasang di server).</em>
              )}
              {!fakturLoading && fakturData?.available && fakturData.total_faktur === 0 && (
                <em>Belum ada faktur asli yang ter-match untuk klien ini di master CSV.</em>
              )}
              {!fakturLoading && fakturData?.available && fakturData.total_faktur > 0 && (
                <>
                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.6rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    <span>{fakturData.total_faktur} faktur</span>
                    <span style={{ color: 'var(--color-success)' }}>Rp {Number(fakturData.total_revenue).toLocaleString('id-ID')}</span>
                  </div>
                  {fakturData.faktur.map((f, i) => (
                    <div key={f.no || i} style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--text-main)', display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono, monospace)' }}>{f.no}</span>
                        <span>{f.tanggal || f.tanggal_raw || '-'}</span>
                      </div>
                      <div style={{ fontSize: '0.75rem', marginTop: '0.15rem' }}>
                        {f.produk.map((p, j) => (
                          <span key={j} style={{ display: 'inline-block', marginRight: '0.6rem' }}>
                            {p.nama} ×{Math.round(p.qty)}
                          </span>
                        ))}
                      </div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-success)', marginTop: '0.1rem' }}>
                        Rp {Number(f.total).toLocaleString('id-ID')}
                      </div>
                    </div>
                  ))}
                  {fakturData.total_faktur > 100 && (
                    <em style={{ display: 'block', marginTop: '0.4rem', fontSize: '0.72rem' }}>
                      Menampilkan 100 dari {fakturData.total_faktur} faktur terbaru.
                    </em>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Maintenance & Remote History */}
          <div className="drawer-section">
            <div className="section-heading">
              <svg style={{ width: 15, height: 15 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Riwayat Servis & Catatan Teknisi
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {client.history && client.history.length > 0 ? (
                client.history.map((h, i) => (
                  <div key={i} style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-main)' }}>
                      {h.date || '-'} &bull; {h.tech || 'Teknisi'} ({h.status || 'Sukses'})
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {h.note || '-'}
                    </div>
                  </div>
                ))
              ) : (
                <em>Belum ada catatan servis khusus pada klien ini.</em>
              )}
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {onEditClient && (
              <button
                className="btn btn-outline btn-sm"
                onClick={onEditClient}
                title="Edit data klien (nama, HP, produk, fee, dll)"
                aria-label="Edit data klien ini"
              >
                ✏️ Edit Data
              </button>
            )}
            <button
              className="btn btn-outline btn-sm"
              onClick={() => onClearPhone(client.id)}
              title="Hapus nomor telepon untuk privasi testing"
              aria-label="Kosongkan nomor telepon klien ini"
            >
              Hapus No HP
            </button>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => onResetClient(client.id)}
              title="Kembalikan data klien ini ke versi original"
              aria-label="Reset klien ini ke versi original"
            >
              Reset Ori
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={notifyOnConnect}
                onChange={(e) => setNotifyOnConnect(e.target.checked)}
              />
              Notif WA Terhubung
            </label>
            <button
              className="btn btn-primary btn-sm"
              onClick={handleLaunchClick}
              disabled={!isRemoteEligible}
              title={isRemoteEligible ? 'Panggil UltraViewer sekarang' : ds.urgency.label}
              aria-label="Panggil UltraViewer sekarang"
            >
              {isRemoteEligible ? (
                <>
                  <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Launch UltraViewer
                </>
              ) : (
                <>
                  <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  Remote Terkunci
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
