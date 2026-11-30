# 01. Plugin Bot WhatsApp Customer Care (`zahir_cs`)

Komponen ini berjalan di atas *runtime* pihak ketiga **Hermes Agent** dan jembatan pesan Node.js untuk menghubungkan kanal WhatsApp dengan layanan REST API **Dashboard Monitoring Pelanggan**.

## Daftar Berkas

- `SOUL.md` — Aturan operasional pelayanan teknis, batasan wewenang bot, gaya bahasa, dan larangan mengarang menu di luar panduan resmi.
- `plugins/zahir_cs/plugin.yaml` — Manifes pendaftaran plugin dan daftar 7 *tool* layanan.
- `plugins/zahir_cs/__init__.py` — Implementasi 7 *tool* (`cek_waktu_dan_tanggal_hari_ini`, `cari_data_klien_zahir`, `input_kredensial_ultraviewer`, `tautkan_nomor_telepon_klien`, `hapus_nomor_telepon_klien`, `cari_panduan_dan_solusi_zahir`, `cari_brosur_dan_katalog_zahir`) serta `pre_gateway_dispatch_hook`.
- `hooks/zahir_slash_guard/HOOK.yaml` & `handler.py` — Penyaring perintah garis miring (`/new`, `/help`, penolakan perintah internal sistem).

> Catatan: Nomor kontak uji pada berkas salinan ini telah disamarkan; berkas `.env` dan token sesi runtime tidak disertakan.
