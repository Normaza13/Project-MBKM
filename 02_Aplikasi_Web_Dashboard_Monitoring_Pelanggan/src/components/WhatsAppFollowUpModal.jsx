import React, { useState, useEffect } from 'react';

export default function WhatsAppFollowUpModal({
  isOpen,
  client,
  onClose,
  onSendViaBot,
  onShowToast
}) {
  const [templateType, setTemplateType] = useState('renewal');
  const [customText, setCustomText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const notify = (msg) => {
    if (onShowToast) onShowToast(msg);
    else alert(msg);
  };

  useEffect(() => {
    if (!client) return;

    const pic = client.pic && client.pic !== '-' ? client.pic : 'Bapak/Ibu';
    const company = client.name || 'Perusahaan';
    const product = client.product || 'Zahir Accounting';
    const expiry = client.customerCareExpiry || client.expiry || 'waktu dekat';
    const feeFormatted = client.fee ? `Rp ${Number(client.fee).toLocaleString('id-ID')}` : 'Rp 3.500.000';

    if (templateType === 'renewal') {
      setCustomText(
        `Halo ${pic} (${company}),\n\nKami dari Customer Care Zahir ingin menginformasikan bahwa masa aktif layanan Customer Care untuk software ${product} Anda akan berakhir pada ${expiry}.\n\nBiaya perpanjangan tahunan adalah ${feeFormatted} (Customer Care 1 Tahun). Tim kami siap mendampingi proses renewal agar operasional sistem akuntansi dan dukungan teknis remote di perusahaan Anda tetap berjalan lancar tanpa kendala.\n\nApakah kami dapat mengirimkan lembar penawaran resminya hari ini? Terima kasih.`
      );
    } else if (templateType === 'proforma') {
      setCustomText(
        `Halo ${pic} (${company}),\n\nMenindaklanjuti kebutuhan software akuntansi di ${company}, berikut kami lampirkan informasi Proforma Invoice resmi untuk paket lisensi/renewal ${product} sebesar ${feeFormatted} + PPN 11%.\n\nPembayaran dapat ditransfer ke rekening resmi PT Zahir Internasional. Setelah konfirmasi pembayaran diterima, kode aktivasi dan pembaruan lisensi akan langsung diproses oleh tim teknis kami. Terima kasih.`
      );
    } else if (templateType === 'support') {
      setCustomText(
        `Halo ${pic} (${company}),\n\nKami dari tim teknisi Zahir Customer Support. Untuk membantu troubleshooting atau aktivasi ulang software ${product} di komputer Anda, mohon pastikan aplikasi UltraViewer sudah terbuka dan informasikan ID Partner beserta Password-nya kepada kami ya.\n\nTim kami siap membantu me-remote sekarang. Terima kasih.`
      );
    }
  }, [client, templateType]);

  if (!isOpen || !client) return null;

  const cleanPhone = (client.phone || '').replace(/[^0-9]/g, '');

  const handleCopy = () => {
    navigator.clipboard.writeText(customText);
    notify('Teks pesan berhasil disalin ke clipboard!');
  };

  const handleOpenWaWeb = () => {
    if (!cleanPhone || cleanPhone === '-') {
      notify('Klien ini belum memiliki nomor telepon WhatsApp yang valid!');
      return;
    }
    let target = cleanPhone;
    if (target.startsWith('08')) target = '628' + target.slice(2);
    else if (target.startsWith('8')) target = '62' + target;

    const url = `https://wa.me/${target}?text=${encodeURIComponent(customText)}`;
    window.open(url, '_blank');
  };

  const handleSendBot = async () => {
    if (!cleanPhone || cleanPhone === '-') {
      notify('Klien ini belum memiliki nomor telepon WhatsApp yang valid!');
      return;
    }
    setIsSending(true);
    try {
      await onSendViaBot(client.phone, customText);
      onClose();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="modal-backdrop open" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="waModalTitle">
      <div className="modal-card" style={{ maxWidth: 620 }}>
        <div className="modal-header">
          <h3 id="waModalTitle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>💬 Template Follow-up WhatsApp</span>
            <span className="chart-badge-tag" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>Resmi CS</span>
          </h3>
          <button className="btn btn-outline btn-icon" onClick={onClose} aria-label="Tutup modal follow up WhatsApp">
            <svg style={{ width: 16, height: 16 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="modal-body" style={{ gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-surface-subtle)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-base)' }}>
            <div>
              <div style={{ fontWeight: 800, color: 'var(--text-main)' }}>{client.name}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>PIC: {client.pic || '-'}</div>
            </div>
            <div className="mono-code" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              {client.phone && client.phone !== '-' ? client.phone : 'Tanpa No. HP'}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Pilih Jenis Template:</label>
            <div className="wa-template-grid">
              <button
                type="button"
                className={`btn btn-sm ${templateType === 'renewal' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTemplateType('renewal')}
              >
                Pengingat Jatuh Tempo
              </button>
              <button
                type="button"
                className={`btn btn-sm ${templateType === 'proforma' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTemplateType('proforma')}
              >
                Penawaran Proforma
              </button>
              <button
                type="button"
                className={`btn btn-sm ${templateType === 'support' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setTemplateType('support')}
              >
                Minta ID Remote UV
              </button>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="waTextarea">Isi Pesan WhatsApp (Dapat Diedit):</label>
            <textarea
              id="waTextarea"
              className="form-input"
              rows="6"
              style={{ height: 'auto', padding: '0.75rem', fontSize: '0.84rem', lineHeight: 1.5, resize: 'vertical' }}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer wa-modal-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
            📋 Salin Pesan
          </button>
          <div className="wa-modal-footer-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleOpenWaWeb} style={{ color: '#047857', borderColor: 'rgba(4, 120, 87, 0.3)' }}>
              💬 Chat WhatsApp
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSendBot} disabled={isSending}>
              {isSending ? 'Mengirim...' : '🚀 Kirim via Bot WA'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
