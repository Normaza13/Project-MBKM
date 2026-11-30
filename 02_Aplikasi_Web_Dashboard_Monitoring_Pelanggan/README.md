# 02. Aplikasi Web Dashboard Monitoring Pelanggan & API Server

Aplikasi satu halaman (*Single-Page Application*) berbasis **React + Vite** yang disajikan satu asal (*single-origin*) bersama layanan backend REST API **Python** (`ThreadedHTTPServer`).

## Daftar Berkas Utama

- `server.py` — Backend HTTP server, otorisasi sesi token `Bearer`, *hashing* kata sandi (`hashlib.scrypt` + *salt*), penulisan berkas atomik (`tempfile` + `os.replace` + `DB_LOCK`), indeks relasi faktur dua tingkat, endpoint `/api/clients`, `/api/tickets`, `/api/faktur/*`, `/api/whatsapp/send`, dan penyaji bundel `dist/`.
- `test_tracker.py` — Skrip pengujian otomatis 39 pemeriksaan dalam 10 kategori pengujian endpoint, keamanan berkas, dan siklus tiket uji.
- `deploy/zahir_web.service` — Unit definisi layanan latar belakang `systemd` Linux.
- `package.json`, `vite.config.js`, `index.html`, `build.sh`, `public/` — Konfigurasi kompilasi Vite dan aset antarmuka.
- `src/` — Kode sumber antarmuka React (`App.jsx`, `main.jsx`, `styles/design-tokens.css`, `services/api.js`, `services/dataScience.js`, serta seluruh komponen di `src/components/`).

> Catatan: Berkas basis data aktual (`clients.json`, `tickets.json`, `users.json`), kredensial bootstrap, dan nomor kontak pelanggan tidak disertakan; data contoh awal pada salinan kode telah disamarkan.
