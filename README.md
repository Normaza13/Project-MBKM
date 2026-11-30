# Lampiran 5. Dokumentasi Luaran Tambahan Proyek Magang Mandiri

- **Mahasiswa:** Indra Maulana R.F.Y. (`24083010105`)
- **Program Studi:** Sains Data, Fakultas Ilmu Komputer, UPN "Veteran" Jawa Timur
- **Mitra Magang:** PT Zahir Internasional Cabang Surabaya
- **Semester:** Ganjil TA 2026/2027 (20 SKS — 8 Mata Kuliah Rekognisi)

## Struktur Folder Luaran Kode Sumber

| Subfolder | Komponen Utama | Kaitan Mata Kuliah Rekognisi |
| :--- | :--- | :--- |
| `01_Plugin_Bot_WhatsApp_Customer_Care/` | `plugins/zahir_cs/__init__.py`, `plugin.yaml`, `hooks/zahir_slash_guard/handler.py`, `HOOK.yaml`, `SOUL.md` | Integrasi Aplikasi Korporasi (`SD221222`), Soft Skill |
| `02_Aplikasi_Web_Dashboard_Monitoring_Pelanggan/` | `server.py`, `test_tracker.py`, `package.json`, `vite.config.js`, `index.html`, `deploy/zahir_web.service`, `public/`, `src/` (`App.jsx`, `components/`, `services/api.js`, `services/dataScience.js`) | Deployment Aplikasi (`SD221235`), Analisis Segmentasi Pelanggan (`SD221210`), Data Storytelling (`SD221236`), Proyek Basis Data |
| `03_Alur_Ekstraksi_Faktur_Penjualan/` | `pipeline_ekstraksi_faktur_mbkm.ipynb`, `build_and_run_notebook.py` | Kecerdasan Bisnis (`SD221209`), Proyek Basis Data |

## Catatan Keamanan dan Privasi Data

Untuk menjaga kerahasiaan informasi bisnis mitra dan privasi pelanggan:
1. Berkas lingkungan (`.env`), kredensial autentikasi, sesi WhatsApp, basis data pelanggan aktual (`clients.json`, `tickets.json`, `users.json`), serta arsip PDF/gambar faktur penjualan asli **tidak disertakan** dalam lampiran ini.
2. Nomor telepon pengujian, ID sesi WhatsApp, serta contoh data awal pada salinan kode lampiran telah **disamarkan** menggunakan nilai sintetis tanpa mengubah logika dan struktur program.
