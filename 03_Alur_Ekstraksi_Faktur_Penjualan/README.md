# 03. Alur Ekstraksi Faktur Penjualan Hibrida

Alur pengolahan arsip faktur penjualan lintas tahun berbasis **Python** menggunakan pembacaan lapisan teks PDF digital (`pypdf` / `PdfReader`) dan pengenalan karakter optik lokal (`Pillow` + `pytesseract`), dilanjutkan dengan pemeriksaan aritmetika tiga tahap dan agregasi per nomor faktur (`no_faktur`).

## Daftar Berkas

- `pipeline_ekstraksi_faktur_mbkm.ipynb` — Notebook utama berisi tahapan inspeksi berkas, ekstraksi PDF digital, praproses & OCR citra lokal, validasi nominal dengan toleransi pembulatan/diskon dealer/PPN, pemisahan dokumen karantina nonfaktur, ekspor CSV, dan ringkasan evaluasi.
- `build_and_run_notebook.py` — Skrip Python untuk membangun dan mengeksekusi sel notebook ekstraksi pada data uji lokal.

> Catatan: Dokumen arsip faktur PDF/gambar asli serta berkas CSV transaksi perusahaan tidak disertakan demi menjaga kerahasiaan data mitra; nama perusahaan pada keluaran notebook salinan ini telah disamarkan.
