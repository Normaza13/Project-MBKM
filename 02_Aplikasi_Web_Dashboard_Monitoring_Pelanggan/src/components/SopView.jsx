import React, { useState } from 'react';

export default function SopView({ onSendTestWa }) {
  const [testMessage, setTestMessage] = useState(
    'Halo, kami dari CS Zahir ingin menginformasikan masa aktif Customer Care Anda akan berakhir 3 hari lagi.'
  );

  return (
    <section id="view-sop" className="view-pane active" aria-labelledby="headingSop">
      <div>
        <h2 id="headingSop" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
          SOP Remote Support & Validasi Customer Care
        </h2>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          Panduan resmi dan syarat kelayakan penanganan bantuan teknis via UltraViewer.
        </p>
      </div>

      <div className="sop-grid">
        <div className="master-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.75rem', color: 'var(--zahir-red)' }}>
            Aturan Baku Remote UltraViewer (Zahir Standard SOP)
          </h3>
          <ol style={{ marginLeft: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.8 }}>
            <li>
              <strong>Verifikasi Customer Care:</strong> Teknisi DILARANG melakukan remote troubleshooting bila masa aktif Customer Care telah EXPIRED, kecuali untuk aktivasi renewal lisensi baru.
            </li>
            <li>
              <strong>Auto-Copy ID:</strong> Saat menekan tombol "1-Klik UltraViewer", sistem menyalin ID partner ke clipboard dan langsung membuka aplikasi UltraViewer di PC teknisi.
            </li>
            <li>
              <strong>Aktivasi Ulang Komputer:</strong> Jika klien habis instal ulang Windows, pastikan serial number cocok dengan dataset master dan lakukan unbind/registrasi ulang dongle HASP.
            </li>
            <li>
              <strong>Kendala Database (.GDB):</strong> Untuk pesan error corrupt atau firebird service not running, arahkan klien backup file sebelum menjalankan repair utilitas <code>gfix</code>.
            </li>
          </ol>
        </div>

        <div className="master-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.75rem', color: 'var(--text-main)' }}>
            Hubungi Teknis CS Khusus (Dry-Run Verifikasi)
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            Uji coba pengiriman notifikasi/template follow-up via bridge WhatsApp server. Sistem terkunci mutlak ke nomor teknisi.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <label htmlFor="testWaInput" className="sr-only">Pesan Follow-up WhatsApp</label>
            <input
              type="text"
              className="form-input"
              id="testWaInput"
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              placeholder="Pesan follow-up..."
              aria-label="Isi pesan testing WhatsApp follow up"
            />
            <button
              className="btn btn-primary btn-sm"
              onClick={() => onSendTestWa(testMessage)}
              aria-label="Kirimkan pesan uji coba via WhatsApp"
            >
              Kirim Pesan Uji Coba
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
