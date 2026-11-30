import React, { useRef, useState } from 'react';

// ponytail: parser CSV line-based (tanpa dukungan newline di dalam quoted field) — data ekspor portal tidak mengandung newline; naikkan ke library bila perlu.
function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function matchIndex(headers, aliases) {
  for (const alias of aliases) {
    const idx = headers.findIndex((h) => h.trim().toLowerCase() === alias);
    if (idx >= 0) return idx;
  }
  return -1;
}

function mapRows(headers, rows) {
  const col = {
    name: matchIndex(headers, ['nama perusahaan', 'company_name']),
    pic: matchIndex(headers, ['pic', 'pic_contact']),
    phone: matchIndex(headers, ['nomor telepon', 'phone_number', 'telepon']),
    product: matchIndex(headers, ['produk', 'product_edition']),
    type: matchIndex(headers, ['tipe kunci', 'license_type']),
    serial: matchIndex(headers, ['nomor seri', 'serial_number']),
    dongle: matchIndex(headers, ['id dongle', 'dongle']),
    expiry: matchIndex(headers, ['jatuh tempo cc', 'customer_care_expiry']),
    fee: matchIndex(headers, ['biaya kontrak', 'annual_fee_idr'])
  };
  if (col.name < 0) return { valid: [], skipped: 0, error: 'Kolom "Nama Perusahaan" tidak ditemukan di CSV.' };

  const valid = [];
  let skipped = 0;
  for (const r of rows) {
    if (!r || r.every((cell) => !String(cell).trim())) continue;
    const name = String(r[col.name] || '').trim();
    if (!name) { skipped++; continue; }
    const feeRaw = col.fee >= 0 ? String(r[col.fee] || '').replace(/[^0-9]/g, '') : '';
    valid.push({
      name,
      pic: col.pic >= 0 ? (String(r[col.pic] || '').trim() || 'PIC Operasional') : 'PIC Operasional',
      phone: col.phone >= 0 ? (String(r[col.phone] || '').trim() || '-') : '-',
      product: col.product >= 0 ? String(r[col.product] || '').trim() : '',
      type: col.type >= 0 ? String(r[col.type] || '').trim() : 'USB Dongle',
      serial: col.serial >= 0 ? String(r[col.serial] || '').trim() : '',
      dongle: col.dongle >= 0 ? String(r[col.dongle] || '').trim() : '',
      customerCareExpiry: col.expiry >= 0 ? String(r[col.expiry] || '').trim() : '',
      fee: feeRaw ? Number(feeRaw) : 0
    });
  }
  return { valid, skipped, error: null };
}

export default function ImportCsvModal({ isOpen, onClose, onImport, onShowToast }) {
  const fileRef = useRef(null);
  const [parsed, setParsed] = useState(null);
  const [fileName, setFileName] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  if (!isOpen) return null;

  const notify = (msg) => (onShowToast ? onShowToast(msg) : alert(msg));

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('File terlalu besar (maksimal 5MB).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        notify('CSV kosong atau hanya berisi header.');
        setParsed(null);
        return;
      }
      const headers = parseCsvLine(lines[0]);
      const rows = lines.slice(1).map(parseCsvLine);
      const result = mapRows(headers, rows);
      if (result.error) {
        notify(result.error);
        setParsed(null);
        return;
      }
      if (result.valid.length === 0) {
        notify('Tidak ada baris valid ditemukan (kolom Nama Perusahaan kosong semua?).');
        setParsed(null);
        return;
      }
      setParsed(result);
      setFileName(file.name);
    };
    reader.onerror = () => notify('Gagal membaca file.');
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!parsed || parsed.valid.length === 0) return;
    setIsImporting(true);
    try {
      await onImport(parsed.valid, parsed.skipped);
      setParsed(null);
      setFileName('');
      if (fileRef.current) fileRef.current.value = '';
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="modal-backdrop open" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="importCsvTitle">
      <div className="modal-card" style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <h3 id="importCsvTitle">Import Klien dari CSV</h3>
          <button type="button" className="btn btn-outline btn-icon" onClick={onClose} aria-label="Tutup modal import CSV">
            <svg style={{ width: 16, height: 16 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="modal-body" style={{ gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Unggah file CSV dengan kolom sama seperti hasil <strong>Ekspor CSV</strong> (Nama Perusahaan, PIC, Nomor Telepon, Produk, Tipe Kunci, Nomor Seri, ID Dongle, Jatuh Tempo CC, Biaya Kontrak). Format EDA (company_name, dst.) juga didukung.
          </p>
          <div className="form-group">
            <label className="form-label" htmlFor="csvFileInput">Pilih File CSV:</label>
            <input
              id="csvFileInput"
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="form-input"
              style={{ padding: '0.5rem' }}
              onChange={handleFile}
            />
          </div>
          {parsed && (
            <div style={{ backgroundColor: 'var(--bg-surface-subtle)', border: '1px solid var(--border-base)', borderRadius: 'var(--radius-md)', padding: '0.85rem 1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-main)' }}>{fileName}</div>
              <div style={{ fontSize: '0.8rem', marginTop: '0.4rem', color: 'var(--text-secondary)' }}>
                ✅ <strong>{parsed.valid.length}</strong> baris siap diimport
                {parsed.skipped > 0 && <> • ⛔ <strong>{parsed.skipped}</strong> baris dilewati (tanpa nama)</>}
              </div>
              <div style={{ fontSize: '0.76rem', marginTop: '0.45rem', color: 'var(--text-muted)' }}>
                Contoh: {parsed.valid.slice(0, 3).map((c) => c.name).join(', ')}
                {parsed.valid.length > 3 && ', ...'}
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Batal</button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleImport}
            disabled={!parsed || parsed.valid.length === 0 || isImporting}
          >
            {isImporting ? 'Mengimpor...' : `Import ${parsed ? parsed.valid.length : 0} Klien`}
          </button>
        </div>
      </div>
    </div>
  );
}
