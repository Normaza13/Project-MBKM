import http.server
import socketserver
import os
import json
import urllib.parse
import urllib.request
import gzip
import hashlib
import hmac
import secrets
import time
import threading
import tempfile
import re

# ponytail: stdlib ThreadingTCPServer + JSON file persistence. Upgrade to FastAPI + SQLite when concurrent multi-user write locks or auth is needed.
PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(DIRECTORY, "clients.json")
ORIGINAL_DB_FILE = os.path.join(DIRECTORY, "clients_original.json")
TICKETS_FILE = os.path.join(DIRECTORY, "tickets.json")
USERS_FILE = os.path.join(DIRECTORY, "users.json")

# Database thread safety lock & in-memory security trackers
DB_LOCK = threading.RLock()
LOGIN_ATTEMPTS = {}  # ip -> [timestamp, ...]

# In-memory active session tokens mapping: token -> session dict
SESSIONS = {}

# scrypt: ~16 MiB per hash — menahan brute-force GPU, masih cepat untuk login 2 user
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**14, 8, 1

def hash_password(password, salt=None):
    if not salt:
        salt = secrets.token_hex(16)
    h = hashlib.scrypt(
        str(password).encode("utf-8"), salt=salt.encode("utf-8"),
        n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, maxmem=32 * 1024 * 1024, dklen=32,
    ).hex()
    return salt, h

def _verify_legacy_sha256(password, salt, stored):
    """Hash warisan sebelum migrasi scrypt: sha256(salt + password) hex 64 char."""
    if not stored or len(stored) != 64:
        return False
    return hmac.compare_digest(
        hashlib.sha256((salt + str(password)).encode("utf-8")).hexdigest(), stored
    )

def init_default_users():
    if not os.path.exists(USERS_FILE):
        # ponytail: bootstrap-only. Password acak ditulis ke file kredensial 600 — tidak ada literal di source.
        pw_admin = secrets.token_urlsafe(12)
        pw_indra = secrets.token_urlsafe(12)
        s1, h1 = hash_password(pw_admin)
        s2, h2 = hash_password(pw_indra)
        default_users = [
            {
                "id": "usr_admin",
                "username": "admin",
                "name": "Administrator Zahir",
                "role": "admin",
                "salt": s1,
                "password_hash": h1,
                "created_at": "2026-09-19"
            },
            {
                "id": "usr_indra",
                "username": "indra",
                "name": "Indra Maulana",
                "role": "specialist",
                "salt": s2,
                "password_hash": h2,
                "created_at": "2026-09-19"
            }
        ]
        with open(USERS_FILE, "w", encoding="utf-8") as f:
            json.dump(default_users, f, ensure_ascii=False, indent=2)
        try:
            fd, cred_tmp = tempfile.mkstemp(dir=DIRECTORY, prefix=".creds_", suffix=".txt")
            with os.fdopen(fd, "w", encoding="utf-8") as cf:
                cf.write(f"admin={pw_admin}\nindra={pw_indra}\n")
            os.chmod(cred_tmp, 0o600)
            os.replace(cred_tmp, os.path.join(DIRECTORY, ".credentials_bootstrap.txt"))
            print("User default dibuat. Kredensial disimpan di .credentials_bootstrap.txt (chmod 600).")
        except Exception as cred_err:
            print("Gagal menulis file kredensial:", cred_err)

def load_users():
    init_default_users()
    try:
        with open(USERS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

def verify_credentials(username, password):
    users = load_users()
    u_clean = str(username).strip().lower()
    target_user = None
    for u in users:
        if u.get("username", "").strip().lower() == u_clean:
            target_user = u
            break
    
    # Constant-time comparison & timing attack mitigation
    salt = target_user.get("salt", "") if target_user else "0" * 32
    _, check_hash = hash_password(str(password), salt)
    if target_user and hmac.compare_digest(check_hash, target_user.get("password_hash", "")):
        return target_user
    # Migrasi transparan: hash warisan sha256 diverifikasi lalu langsung di-upgrade ke scrypt
    if target_user and _verify_legacy_sha256(str(password), salt, target_user.get("password_hash", "")):
        new_salt, new_hash = hash_password(password)
        target_user["salt"] = new_salt
        target_user["password_hash"] = new_hash
        try:
            save_users_atomic(users)
        except Exception as up_err:
            print("Gagal upgrade hash ke scrypt:", up_err)
        return target_user
    return None

DEFAULT_CLIENTS = [
    {
        "id": 1,
        "name": "PT Nusantara Niaga Mitra 01",
        "pic": "PIC Contoh 01",
        "product": "Zahir Accounting 6 Enterprise",
        "type": "USB Dongle",
        "serial": "ZHR-SBY-00002",
        "expiry": "2026-09-18",
        "phone": "6281100000001",
        "fee": 9500000,
        "industry": "Manufaktur & Distribusi",
        "dongle": "DNG-SBY-002",
        "pipeline": "Quote Terkirim",
        "customerCare": True,
        "customerCareExpiry": "2027-03-10",
        "remoteStatus": "Siap Di-remote",
        "modules": ["Buku Besar", "Persediaan Multi-Gudang", "Produksi", "Multi-Currency"],
        "history": [
            {"date": "2025-09-15", "tech": "Indra", "status": "Sukses", "note": "Aktivasi awal USB Dongle di PC Server"}
        ]
    },
    {
        "id": 2,
        "name": "PT Nusantara Niaga Mitra 02",
        "pic": "PIC Contoh 02",
        "product": "Zahir Accounting 6 Standard",
        "type": "USB Dongle",
        "serial": "ZHR-SBY-00003",
        "expiry": "2026-09-16",
        "phone": "6281100000001",
        "fee": 3500000,
        "industry": "Ekspedisi & Logistik",
        "dongle": "DNG-SBY-003",
        "pipeline": "Belum Dihubungi",
        "customerCare": False,
        "customerCareExpiry": "Expired Mei 2026",
        "remoteStatus": "Tidak Berhak Remote",
        "modules": ["Kas & Bank", "Hutang Piutang", "Proyek & Departemen"],
        "history": []
    },
    {
        "id": 3,
        "name": "PT Nusantara Niaga Mitra 03",
        "pic": "PIC Contoh 03",
        "product": "Zahir Online Professional",
        "type": "Cloud Softkey",
        "serial": "ZHR-SBY-00004",
        "expiry": "2026-08-30",
        "phone": "6281100000001",
        "fee": 9500000,
        "industry": "Konsultan IT & Cloud",
        "dongle": "DNG-SBY-004",
        "pipeline": "Menunggu PO",
        "customerCare": True,
        "customerCareExpiry": "2027-01-15",
        "remoteStatus": "Menunggu UltraViewer",
        "modules": ["Multi-User 5 Lisensi", "Konsolidasi Laporan", "Auto Bank Reconcile"],
        "history": []
    },
    {
        "id": 4,
        "name": "PT Nusantara Niaga Mitra 04",
        "pic": "PIC Contoh 04",
        "product": "Zahir Accounting 6 Small Business",
        "type": "USB Dongle",
        "serial": "ZHR-SBY-00005",
        "expiry": "2026-10-09",
        "phone": "6281100000001",
        "fee": 1500000,
        "industry": "Retail Elektronik",
        "dongle": "DNG-SBY-005",
        "pipeline": "Belum Dihubungi",
        "customerCare": False,
        "customerCareExpiry": "Non-Aktif",
        "remoteStatus": "Tidak Berhak Remote",
        "modules": ["Kasir Point of Sales", "Kartu Stok Barang"],
        "history": []
    },
    {
        "id": 5,
        "name": "PT Nusantara Niaga Mitra 05",
        "pic": "PIC Contoh 05",
        "product": "Zahir Online Essential",
        "type": "Cloud Softkey",
        "serial": "ZHR-SBY-00006",
        "expiry": "2027-04-18",
        "phone": "6281100000001",
        "fee": 7000000,
        "industry": "Agensi Periklanan",
        "dongle": "DNG-SBY-006",
        "pipeline": "Lunas / Perpanjang",
        "customerCare": True,
        "customerCareExpiry": "2027-06-20",
        "remoteStatus": "Selesai Diaktivasi",
        "modules": ["Penjualan & Pembelian", "Multi-Dept 4 Departemen"],
        "history": [
            {"date": "2026-04-10", "tech": "Indra", "status": "Sukses", "note": "Migrasi database cloud"}
        ]
    },
    {
        "id": 6,
        "name": "PT Nusantara Niaga Mitra 06",
        "pic": "PIC Contoh 06",
        "product": "Zahir Online Simply",
        "type": "Cloud Softkey",
        "serial": "ZHR-SBY-00007",
        "expiry": "2026-09-14",
        "phone": "6281100000001",
        "fee": 999000,
        "industry": "Pelayanan Medis",
        "dongle": "DNG-SBY-007",
        "pipeline": "Quote Terkirim",
        "customerCare": False,
        "customerCareExpiry": "Expired Agustus 2026",
        "remoteStatus": "Tidak Berhak Remote",
        "modules": ["Buku Kas", "Laporan Laba Rugi Sederhana"],
        "history": []
    },
    {
        "id": 7,
        "name": "PT Nusantara Niaga Mitra 07",
        "pic": "PIC Contoh 07",
        "product": "Zahir Accounting 6 Enterprise",
        "type": "USB Dongle",
        "serial": "ZHR-SBY-00008",
        "expiry": "2027-01-25",
        "phone": "6281100000001",
        "fee": 9500000,
        "industry": "Kontraktor & Sipil",
        "dongle": "DNG-SBY-008",
        "pipeline": "Lunas / Perpanjang",
        "customerCare": True,
        "customerCareExpiry": "2027-02-28",
        "remoteStatus": "Selesai Diaktivasi",
        "modules": ["Job Costing Proyek", "Fixed Assets", "Buku Besar Otomatis"],
        "history": [
            {"date": "2026-01-20", "tech": "Indra", "status": "Sukses", "note": "Renewal tahunan via UltraViewer (ID tersimpan aman)"}
        ]
    }
]

def load_original_clients():
    if os.path.exists(ORIGINAL_DB_FILE):
        try:
            with open(ORIGINAL_DB_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return DEFAULT_CLIENTS

def load_clients():
    with DB_LOCK:
        if not os.path.exists(DB_FILE):
            orig = load_original_clients()
            save_clients(orig)
            return orig
        try:
            with open(DB_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    return data
        except Exception as e:
            print("Error reading clients.json, falling back to original:", e)
        return load_original_clients()

def save_clients(data):
    with DB_LOCK:
        dir_name = os.path.dirname(DB_FILE)
        fd, temp_path = tempfile.mkstemp(dir=dir_name, prefix="clients_", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            os.replace(temp_path, DB_FILE)
        except Exception:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise

def save_users_atomic(users):
    fd, tmp = tempfile.mkstemp(dir=DIRECTORY, prefix="users_", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(users, f, ensure_ascii=False, indent=2)
        os.chmod(tmp, 0o640)
        os.replace(tmp, USERS_FILE)
    except Exception:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise

def load_tickets():
    with DB_LOCK:
        if not os.path.exists(TICKETS_FILE):
            return []
        try:
            with open(TICKETS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, list):
                    return data
        except Exception:
            return []
        return []

def save_tickets(data):
    with DB_LOCK:
        dir_name = os.path.dirname(TICKETS_FILE)
        fd, temp_path = tempfile.mkstemp(dir=dir_name, prefix="tickets_", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            os.replace(temp_path, TICKETS_FILE)
        except Exception:
            if os.path.exists(temp_path):
                os.remove(temp_path)
            raise

def classify_conversation(full_text: str, latest_msg: str = ""):
    """Menganalisis riwayat percakapan utuh klien untuk menentukan klaster masalah utama, status, dan ringkasan."""
    import re
    combined = (str(full_text) + " " + str(latest_msg)).lower()
    
    # 1. Ekstraksi UltraViewer ID & Password
    uv_id = None
    uv_pass = None
    m_id = re.search(r'(?:id|your id|id partner|partner id)[:\s]*([0-9\s]{8,12})', combined)
    if m_id:
        uv_id = re.sub(r'\s+', ' ', m_id.group(1).strip())
    else:
        m_id_raw = re.search(r'\b(\d{2,3}[\s.-]\d{3}[\s.-]\d{3})\b', combined)
        if m_id_raw:
            uv_id = m_id_raw.group(1).strip()
            
    m_pass = re.search(r'(?:pass|password|pw|pasword)[:\s]*([a-zA-Z0-9]{4,12})', combined)
    if m_pass:
        uv_pass = m_pass.group(1).strip()

    # 2. Deteksi Klaster Masalah
    # A. Reinstal PC & Aktivasi Ulang (Prioritas tinggi)
    if any(k in combined for k in [
        "reinstal", "re-instal", "install ulang", "instal ulang", "habis diinstal", 
        "habis install", "habis diinstall", "ganti pc", "ganti laptop", "ganti komputer", 
        "format pc", "pindah pc", "pindah laptop", "komputer baru", "laptop baru"
    ]):
        category = "Reinstal PC & Permohonan Aktivasi"
        status = "Siap Remote" if uv_id else "Menunggu Teknisi"
        summary = "Klien membutuhkan aktivasi ulang software Zahir setelah komputer/laptop diinstal ulang atau diganti baru."

    # B. Permintaan Remote Teknisi (UltraViewer Siap)
    elif uv_id or any(k in combined for k in ["remotin", "tolong remote", "minta remote", "bisa remote", "bantu remote"]):
        category = "Bantuan Remote UltraViewer (Kendala Operasional)"
        status = "Siap Remote" if uv_id else "Menunggu Teknisi"
        summary = f"Klien meminta bantuan remote teknisi via UltraViewer (ID: {uv_id or 'Standby'}, Pass: {uv_pass or '-'})."

    # C. Lisensi Expired / Perpanjangan Customer Care
    elif any(k in combined for k in ["customer care habis", "cc habis", "langganan habis", "renewal", "perpanjang", "expired", "kadaluarsa", "lisensi habis", "masa aktif habis"]):
        category = "Lisensi Expired / Perpanjangan Customer Care"
        status = "Menunggu Teknisi"
        summary = "Masa aktif Customer Care atau lisensi tahunan Zahir telah kedaluwarsa dan membutuhkan perpanjangan/aktivasi."

    # D. Error Pembukuan & Neraca Tidak Seimbang
    elif any(k in combined for k in ["neraca", "balance", "tidak seimbang", "ga balance", "gak balance", "selisih saldo", "hitung ulang saldo", "hitung ulang hpp", "alat bantu"]):
        category = "Error Pembukuan / Neraca Tidak Seimbang"
        status = "Kendala Teknis"
        summary = "Klien mengalami kendala neraca tidak seimbang, selisih perhitungan saldo akun, atau perbaikan data transaksi."

    # E. Kerusakan Database & File (.GDB)
    elif any(k in combined for k in ["database", "corrupt", "gfix", "firebird", "cannot open", "file rusak", "force close", "crash", "tidak bisa buka data"]):
        category = "Kerusakan Database & File Data (.GDB)"
        status = "Kendala Teknis"
        summary = "Database Zahir mengalami corrupt, crash saat dibuka, atau kendala service database Firebird."

    # F. Kendala Hardware / POS & Printer Kasir
    elif any(k in combined for k in ["printer", "struk", "kasir", "drawer", "laci uang", "barcode", "scanner", "pos", "dongle"]):
        category = "Kendala Hardware / Kasir POS & Printer"
        status = "Kendala Teknis"
        summary = "Kendala operasional kasir, printer struk nota tidak mencetak, atau perangkat scanner/dongle."

    # G. Konsultasi Sales & Tambah Modul
    elif any(k in combined for k in ["harga", "biaya", "beli", "paket", "modul", "tambah user", "lisensi baru", "upgrade", "promo", "proforma", "supermarket", "kelontong", "toko baru"]):
        category = "Konsultasi Produk Baru / Tambahan Modul (Sales)"
        status = "Follow Up Sales"
        summary = "Klien berkonsultasi mengenai kebutuhan software baru, penambahan user/modul kasir, atau estimasi harga."

    # H. Akses Login / Lupa Password
    elif any(k in combined for k in ["lupa password", "password salah", "user terkunci", "login gagal", "user id", "reset password"]):
        category = "Akses Login / Reset Password User"
        status = "Menunggu Teknisi"
        summary = "Kendala login pengguna, lupa password akun administrator, atau user masih terdeteksi aktif login."

    # I. Troubleshooting Umum (Kirim Screenshot / Panduan)
    elif any(k in combined for k in ["[image received]", "screenshot", "tangkapan layar", "gambar"]):
        category = "Troubleshooting & Kendala Operasional"
        status = "Menunggu Teknisi"
        summary = "Klien mengirimkan tangkapan layar kendala teknis dan menunggu pengecekan lebih lanjut oleh tim support."

    else:
        category = "Pertanyaan Layanan & Panduan CS"
        status = "Menunggu Teknisi"
        clean_snip = re.sub(r'\[Reaction:.*?\]', 'Konfirmasi chat selesai', str(latest_msg))
        summary = f"Klien menanyakan panduan operasional layanan Zahir: \"{clean_snip[:70]}\""

    return category, status, summary, uv_id, uv_pass

FAKTUR_CSV_PATH = "/home/server/Data Klient Zahir/faktur_penjualan_zahir.csv"
FAKTUR_CACHE = {"mtime": None, "available": False, "rows": [], "by_client": {}, "summary": None}

LEGAL_PREFIX_RE = re.compile(r'^(pt|cv|ud|koperasi|yayasan|kp|pabrik|toko|kv)\b[\s.\-]*', re.IGNORECASE)
# Faktur CSV sering menulis prefix legal di AKHIR nama ("ABBASY JAYA PERKASA PT") —
# strip kedua-duanya agar exact-match tidak meleset (analisis data 25 Sep 2026: 275/293).
LEGAL_SUFFIX_RE = re.compile(r'\s*\b(pt|cv|ud|kp|kv|persero|tbk)$', re.IGNORECASE)

def _norm_phone_key(phone):
    digits = re.sub(r'\D', '', str(phone or ''))
    if digits.startswith('0') and len(digits) >= 10:
        digits = '62' + digits[1:]
    elif digits.startswith('8') and len(digits) >= 9:
        digits = '62' + digits
    return digits[-11:] if len(digits) >= 9 else digits

def _norm_name_key(name):
    s = str(name or '').upper().strip()
    s = re.sub(r'[^\w\s]', ' ', s)
    s = LEGAL_PREFIX_RE.sub('', s).strip()
    s = LEGAL_SUFFIX_RE.sub('', s).strip()
    return re.sub(r'\s+', ' ', s)

def _parse_faktur_date(raw):
    bulan = {'jan': 1, 'january': 1, 'feb': 2, 'february': 2, 'mar': 3, 'march': 3,
             'apr': 4, 'april': 4, 'may': 5, 'mei': 5, 'jun': 6, 'june': 6,
             'jul': 7, 'july': 7, 'aug': 8, 'august': 8, 'agu': 8, 'agt': 8, 'ags': 8,
             'sep': 9, 'september': 9, 'oct': 10, 'october': 10, 'okt': 10,
             'nov': 11, 'november': 11, 'dec': 12, 'december': 12, 'des': 12}
    s = str(raw or '').strip()
    # ISO: 2020-08-04
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        try:
            return f"{int(m.group(1)):04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
        except ValueError:
            return None
    # Opsional weekday prefix: "Tuesday, 26-May-2026" / "28-Aug-2026" / "04 August 2020"
    s = re.sub(r'^[A-Za-z]+,\s*', '', s)
    m = re.match(r'^(\d{1,2})[-/\s]([A-Za-z]+)[-/\s](\d{4})', s)
    if m and m.group(2).lower() in bulan:
        try:
            return f"{int(m.group(3)):04d}-{bulan[m.group(2).lower()]:02d}-{int(m.group(1)):02d}"
        except ValueError:
            return None
    return None

def _load_faktur(force=False):
    """Cache module-level; re-scan hanya saat mtime CSV berubah. Grace jika SSD tidak tersedia.

    Hardening 25 Sep 2026: parse CSV 3MB + build index berat dilakukan DI LUAR DB_LOCK
    (sebelumnya memblok semua endpoint API selama rebuild); hanya fast-path check
    dan swap hasil yang memakai lock.
    """
    with DB_LOCK:
        try:
            mtime = os.path.getmtime(FAKTUR_CSV_PATH)
        except OSError:
            FAKTUR_CACHE.update({"available": False, "rows": [], "index": None, "summary": None, "mtime": None, "indexed": False})
            return FAKTUR_CACHE
        if not force and FAKTUR_CACHE["mtime"] == mtime and FAKTUR_CACHE.get("indexed"):
            return FAKTUR_CACHE

    # --- rebuild berat: tanpa DB_LOCK (thread lain tetap dilayani) ---
    try:
        import csv as _csv
        rows = []
        with open(FAKTUR_CSV_PATH, "r", encoding="utf-8", errors="ignore", newline="") as f:
            for rec in _csv.DictReader(f):
                try:
                    rows.append({
                        "no": str(rec.get("no_faktur", "")).strip(),
                        "tanggal": _parse_faktur_date(rec.get("tanggal")),
                        "tanggal_raw": str(rec.get("tanggal", "")).strip(),
                        "klien": str(rec.get("nama_klien", "")).strip(),
                        "telepon": str(rec.get("no_telepon", "")).strip(),
                        "produk": str(rec.get("nama_produk", "")).strip(),
                        "qty": float(str(rec.get("qty", "0") or 0)),
                        "satuan": str(rec.get("unit", "")).strip(),
                        "harga": float(str(rec.get("harga_satuan", "0") or 0)),
                        "diskon": float(str(rec.get("diskon_pct", "0") or 0)),
                        "subtotal": float(str(rec.get("subtotal_produk", "0") or 0)),
                        "total": float(str(rec.get("grand_total_faktur", "0") or 0))
                    })
                except (ValueError, TypeError):
                    continue
    except OSError as read_err:
        print("Gagal membaca CSV faktur:", read_err)
        with DB_LOCK:
            FAKTUR_CACHE.update({"available": False, "rows": [], "index": None, "summary": None, "mtime": mtime, "indexed": False})
        return FAKTUR_CACHE

    # Index per faktur (bukan per baris produk) utk hitung coverage & revenue per faktur
    faktur_agg = {}
    for r in rows:
        key = r["no"] or f"{r['klien']}|{r['tanggal_raw']}|{r['produk']}"
        agg = faktur_agg.setdefault(key, {
            "no": r["no"], "tanggal": r["tanggal"], "tanggal_raw": r["tanggal_raw"], "klien": r["klien"],
            "telepon": r["telepon"], "produk": [], "total": 0.0, "_total_max": 0.0
        })
        agg["produk"].append({"nama": r["produk"], "qty": r["qty"], "satuan": r["satuan"], "harga": r["harga"]})
        agg["total"] += r["subtotal"]
        agg["_total_max"] = max(agg["_total_max"], r["total"])

    by_client_index = {"phone": {}, "name_exact": {}}
    for key, agg in faktur_agg.items():
        agg["total"] = agg["_total_max"] if agg["_total_max"] > 0 else agg["total"]
        agg.pop("_total_max", None)
        pk = _norm_phone_key(agg["telepon"])
        if pk:
            by_client_index["phone"].setdefault(pk, []).append(agg)
        nk = _norm_name_key(agg["klien"])
        if nk:
            by_client_index["name_exact"].setdefault(nk, []).append(agg)

    # --- swap hasil: atomic di bawah lock ---
    with DB_LOCK:
        FAKTUR_CACHE.update({
            "mtime": mtime, "available": True, "rows": rows,
            "faktur_agg": list(faktur_agg.values()),
            "index": by_client_index,
            "summary": None,
            "indexed": True
        })
    return FAKTUR_CACHE

def _match_client_faktur(client):
    """Return (faktur_list, match_method) untuk satu klien portal."""
    cache = _load_faktur()
    if not cache["available"]:
        return [], None
    idx = cache["index"]
    pk = _norm_phone_key(client.get("phone"))
    if pk and pk in idx["phone"]:
        return sorted(idx["phone"][pk], key=lambda a: a.get("tanggal") or "", reverse=True), "hp"
    nk = _norm_name_key(client.get("name"))
    if nk and nk in idx["name_exact"]:
        return sorted(idx["name_exact"][nk], key=lambda a: a.get("tanggal") or "", reverse=True), "nama"
    # Guard hardening 25 Sep 2026: fallback containment "nama-mirip" dihapus —
    # berisiko menampilkan faktur klien LAIN di halaman klien yang salah.
    # Hanya phone & nama eksak yang dianggap match; sisanya "tidak ditemukan".
    return [], None

def _build_faktur_summary():
    cache = _load_faktur()
    if not cache["available"]:
        return {"available": False, "reason": "SSD faktur tidak tersedia di server"}
    # Hardening 25 Sep 2026: compute di luar DB_LOCK (matcher kini O(1) per klien);
    # snapshot lokal supaya rebuild concurrent tidak mengubah data di tengah perhitungan.
    # Double-compute race aman: hasil deterministik, tulisan terakhir menang.
    if cache["summary"] is not None:
        return cache["summary"]

    fakturs = list(cache["faktur_agg"])
    total_rev = sum(f["total"] for f in fakturs)
    dates = [f["tanggal"] for f in fakturs if f["tanggal"]]
    years = {}
    for f in fakturs:
        if f["tanggal"]:
            years[f["tanggal"][:4]] = years.get(f["tanggal"][:4], 0) + f["total"]
    rows = list(cache["rows"])
    prod_rev = {}
    prod_qty = {}
    for r in rows:
        if r["produk"]:
            prod_rev[r["produk"]] = prod_rev.get(r["produk"], 0) + r["subtotal"]
            prod_qty[r["produk"]] = prod_qty.get(r["produk"], 0) + r["qty"]
    top_products = sorted(prod_rev.items(), key=lambda kv: kv[1], reverse=True)[:8]

    # Coverage: berapa klien portal yang ter-match faktur
    clients = load_clients()
    matched = 0
    for c in clients:
        fl, _m = _match_client_faktur(c)
        if fl:
            matched += 1

    summary = {
        "available": True,
        "total_baris": len(rows),
        "total_faktur": len(fakturs),
        "total_revenue": round(total_rev),
        "date_min": min(dates) if dates else None,
        "date_max": max(dates) if dates else None,
        "per_year_revenue": [{"tahun": y, "revenue": round(v)} for y, v in sorted(years.items())],
        "top_products": [{"nama": p, "revenue": round(v), "qty": prod_qty.get(p, 0)} for p, v in top_products],
        "coverage": {
            "total_klien": len(clients),
            "matched": matched,
            "match_rate_pct": round(matched * 100 / len(clients), 1) if clients else 0
        }
    }
    cache["summary"] = summary
    return summary

DIST_DIR = os.path.join(DIRECTORY, "dist")
# Fail-closed: jika dist belum dibuild, jangan pernah fallback menyajikan folder proyek (bocor users.json/server.py).
if not os.path.exists(os.path.join(DIST_DIR, "index.html")):
    raise SystemExit("FATAL: dist/index.html tidak ditemukan. Jalankan 'bash build.sh' terlebih dahulu.")
STATIC_DIR = DIST_DIR

class ZahirAPIHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def end_headers(self):
        # Security headers di semua response (JSON, HTML, asset, termasuk error pages)
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
            "default-src 'self'; script-src 'self'; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'")
        super().end_headers()

    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        accept = self.headers.get("Accept-Encoding", "")
        use_gzip = "gzip" in accept and len(body) > 500
        if use_gzip:
            body = gzip.compress(body, compresslevel=6)

        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def get_client_ip(self):
        # Via Cloudflare tunnel (koneksi 127.0.0.1) pakai IP asli dari header CF;
        # koneksi langsung (LAN) tetap pakai IP socket agar header tidak bisa dipalsukan.
        if self.client_address[0] == "127.0.0.1":
            return self.headers.get("CF-Connecting-IP") or self.client_address[0]
        return self.client_address[0]

    def get_authenticated_user(self):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth.split("Bearer ", 1)[1].strip()
        session = SESSIONS.get(token)
        if not session:
            return None
        # Session valid for 7 days
        if time.time() - session.get("created_at", 0) > 7 * 86400:
            del SESSIONS[token]
            return None
        return session

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        clean_path = parsed.path.split("?", 1)[0].split("#", 1)[0]
        if clean_path in ("/", "/index.html"):
            index_path = os.path.join(STATIC_DIR, "index.html")
            if os.path.exists(index_path):
                with open(index_path, "rb") as f:
                    content = f.read()
                accept = self.headers.get("Accept-Encoding", "")
                use_gzip = "gzip" in accept and len(content) > 500
                if use_gzip:
                    content = gzip.compress(content, compresslevel=6)
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                if use_gzip:
                    self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(content)))
                self.send_header("Cache-Control", "no-cache")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("X-Frame-Options", "SAMEORIGIN")
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(content)
                return

        if clean_path.startswith("/assets/"):
            rel_file = clean_path.lstrip("/").replace("\\", "/")
            if ".." in rel_file:
                self.send_error(403, "Access Denied")
                return
            norm_path = os.path.abspath(os.path.join(STATIC_DIR, rel_file))
            real_static = os.path.abspath(STATIC_DIR)
            if not norm_path.startswith(real_static + os.sep):
                self.send_error(403, "Access Denied")
                return
            if os.path.exists(norm_path) and os.path.isfile(norm_path):
                with open(norm_path, "rb") as f:
                    content = f.read()
                ctype = "application/javascript" if clean_path.endswith(".js") else "text/css" if clean_path.endswith(".css") else "application/octet-stream"
                accept = self.headers.get("Accept-Encoding", "")
                use_gzip = "gzip" in accept and len(content) > 500
                if use_gzip:
                    content = gzip.compress(content, compresslevel=6)
                self.send_response(200)
                self.send_header("Content-Type", f"{ctype}; charset=utf-8")
                if use_gzip:
                    self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(content)))
                self.send_header("Cache-Control", "public, max-age=31536000, immutable")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(content)
                return
            else:
                self.send_error(404, "File Not Found")
                return

        if parsed.path == "/api/auth/me":
            user = self.get_authenticated_user()
            if not user:
                return self._send_json(401, {"error": "Unauthorized", "code": "UNAUTHORIZED"})
            return self._send_json(200, {"success": True, "user": user})

        if parsed.path == "/api/clients":
            if not self.get_authenticated_user():
                return self._send_json(401, {"error": "Unauthorized. Silakan login terlebih dahulu untuk mengakses data.", "code": "UNAUTHORIZED"})
            self._send_json(200, load_clients())
        elif parsed.path == "/api/status":
            user = self.get_authenticated_user()
            if user:
                self._send_json(200, {"status": "ok", "authenticated": True, "db": DB_FILE, "total": len(load_clients()), "total_tickets": len(load_tickets()), "user": user["name"]})
            else:
                self._send_json(200, {"status": "ok", "authenticated": False, "auth_required": True})
        elif parsed.path == "/api/tickets":
            if not self.get_authenticated_user():
                return self._send_json(401, {"error": "Unauthorized. Silakan login terlebih dahulu untuk mengakses data.", "code": "UNAUTHORIZED"})
            self._send_json(200, load_tickets())
        elif parsed.path == "/api/remote/status":
            if not self.get_authenticated_user():
                return self._send_json(401, {"error": "Unauthorized", "code": "UNAUTHORIZED"})
            log_path = r"C:\Program Files (x86)\UltraViewer\ConnectionLog.log"
            last_entry = None
            if os.path.exists(log_path):
                try:
                    with open(log_path, "r", encoding="utf-8", errors="ignore") as lf:
                        lines = [l.strip() for l in lf.readlines() if l.strip()]
                        if lines:
                            last_entry = lines[-1]
                except Exception:
                    pass
            self._send_json(200, {
                "active": getattr(self.server, "active_remote_session", False),
                "session_info": getattr(self.server, "active_remote_info", None),
                "last_log_entry": last_entry
            })
        elif parsed.path == "/api/faktur/summary":
            if not self.get_authenticated_user():
                return self._send_json(401, {"error": "Unauthorized", "code": "UNAUTHORIZED"})
            self._send_json(200, _build_faktur_summary())
        elif parsed.path.startswith("/api/faktur/client/"):
            if not self.get_authenticated_user():
                return self._send_json(401, {"error": "Unauthorized", "code": "UNAUTHORIZED"})
            try:
                cid = int(parsed.path.rsplit("/", 1)[1])
            except ValueError:
                return self._send_json(400, {"error": "Invalid client ID"})
            target = next((c for c in load_clients() if c["id"] == cid), None)
            if not target:
                return self._send_json(404, {"error": "Client not found"})
            fakturs, method = _match_client_faktur(target)
            self._send_json(200, {
                "available": _load_faktur()["available"],
                "match_method": method,
                "total_faktur": len(fakturs),
                "total_revenue": round(sum(f["total"] for f in fakturs)),
                "faktur": [
                    {
                        "no": f["no"], "tanggal": f["tanggal"], "tanggal_raw": f["tanggal_raw"],
                        "klien": f["klien"], "produk": f["produk"][:6], "total": round(f["total"])
                    }
                    for f in fakturs[:100]
                ]
            })
        else:
            super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        clean_path = parsed.path.split("?", 1)[0].split("#", 1)[0]

        raw_len = self.headers.get("Content-Length", "0")
        try:
            content_len = int(raw_len)
            if content_len < 0 or content_len > 10 * 1024 * 1024:  # Max 10MB
                return self._send_json(413, {"error": "Payload too large (Max 10MB)"})
        except (ValueError, TypeError):
            return self._send_json(400, {"error": "Invalid Content-Length header"})

        post_body = self.rfile.read(content_len).decode("utf-8", errors="ignore") if content_len > 0 else "{}"

        # Handle non-API POST requests (e.g. Cloudflare Access callbacks, browser reload, or form submits to root)
        if not clean_path.startswith("/api/"):
            if clean_path in ("/", "/index.html"):
                self.do_GET()
                return
            self.send_response(303)
            self.send_header("Location", "/")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            return

        try:
            data = json.loads(post_body)
        except Exception:
            return self._send_json(400, {"error": "Invalid JSON format"})

        if parsed.path == "/api/auth/login":
            client_ip = self.get_client_ip()
            now = time.time()
            attempts = [t for t in LOGIN_ATTEMPTS.get(client_ip, []) if now - t < 300]
            LOGIN_ATTEMPTS[client_ip] = attempts
            if len(attempts) >= 5:
                return self._send_json(429, {
                    "error": "Terlalu banyak percobaan login gagal. Silakan tunggu 5 menit.",
                    "code": "RATE_LIMITED"
                })

            username = data.get("username", "")
            password = data.get("password", "")
            user = verify_credentials(username, password)
            if user:
                LOGIN_ATTEMPTS.pop(client_ip, None)
                token = secrets.token_hex(32)
                session_data = {
                    "user_id": user["id"],
                    "username": user["username"],
                    "name": user["name"],
                    "role": user["role"],
                    "created_at": time.time()
                }
                SESSIONS[token] = session_data
                return self._send_json(200, {
                    "success": True,
                    "token": token,
                    "user": {
                        "id": user["id"],
                        "username": user["username"],
                        "name": user["name"],
                        "role": user["role"]
                    }
                })
            else:
                LOGIN_ATTEMPTS.setdefault(client_ip, []).append(now)
                return self._send_json(401, {
                    "success": False,
                    "error": "Username atau kata sandi tidak valid. Silakan coba lagi."
                })

        elif parsed.path == "/api/auth/logout":
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                tok = auth.split("Bearer ", 1)[1].strip()
                if tok in SESSIONS:
                    del SESSIONS[tok]
            return self._send_json(200, {"success": True, "message": "Berhasil logout."})

        elif parsed.path == "/api/auth/change-password":
            user = self.get_authenticated_user()
            if not user:
                return self._send_json(401, {"success": False, "error": "Unauthorized", "code": "UNAUTHORIZED"})

            old_pw = str(data.get("old_password", ""))
            new_pw = str(data.get("new_password", ""))
            if len(new_pw) < 8:
                return self._send_json(400, {"success": False, "error": "Password baru minimal 8 karakter."})

            users = load_users()
            target = next((u for u in users if u.get("id") == user.get("user_id")), None)
            if not target:
                return self._send_json(404, {"success": False, "error": "User tidak ditemukan."})

            _, check_hash = hash_password(old_pw, target.get("salt", ""))
            stored_hash = target.get("password_hash", "")
            if not (hmac.compare_digest(check_hash, stored_hash)
                    or _verify_legacy_sha256(old_pw, target.get("salt", ""), stored_hash)):
                return self._send_json(400, {"success": False, "error": "Password lama salah."})

            new_salt, new_hash = hash_password(new_pw)
            target["salt"] = new_salt
            target["password_hash"] = new_hash
            save_users_atomic(users)

            # Sinkronkan file kredensial bootstrap agar tidak stale (abaikan jika tidak ada)
            cred_file = os.path.join(DIRECTORY, ".credentials_bootstrap.txt")
            if os.path.exists(cred_file):
                try:
                    with open(cred_file, "r", encoding="utf-8") as cf:
                        lines = [l for l in cf.read().splitlines() if l and not l.startswith("#")]
                    lines = [l for l in lines if l.split("=", 1)[0] != target["username"]]
                    lines.append(f"{target['username']}={new_pw}")
                    fd, cred_tmp = tempfile.mkstemp(dir=DIRECTORY, prefix=".creds_", suffix=".txt")
                    with os.fdopen(fd, "w", encoding="utf-8") as cf:
                        cf.write("# Kredensial Zahir Portal - diperbarui otomatis\n")
                        cf.write("\n".join(lines) + "\n")
                    os.chmod(cred_tmp, 0o600)
                    os.replace(cred_tmp, cred_file)
                except Exception as cred_err:
                    print("Gagal memperbarui file kredensial:", cred_err)

            # Paksa semua sesi user ini login ulang
            for tok in [t for t, s in list(SESSIONS.items()) if s.get("user_id") == target["id"]]:
                SESSIONS.pop(tok, None)

            return self._send_json(200, {"success": True, "message": "Password berhasil diganti. Silakan login kembali."})

        # STRICT AUTH CHECK: All other POST endpoints require valid authentication!
        user = self.get_authenticated_user()
        if not user:
            return self._send_json(401, {"error": "Unauthorized. Silakan login terlebih dahulu.", "code": "UNAUTHORIZED"})

        clients = load_clients()

        if parsed.path == "/api/remote/launch":
            import subprocess
            uv_path = r"C:\Program Files (x86)\UltraViewer\UltraViewer_Desktop.exe"
            raw_id = str(data.get("id", "")).strip()
            partner_pass = str(data.get("pass", "")).strip()
            client_name = data.get("client_name", "Klien")
            
            # Anti-RCE: Sanitize partner ID to strictly digits
            clean_digits = re.sub(r"[^\d]", "", raw_id)
            if raw_id and not re.match(r"^\d{6,12}$", clean_digits):
                return self._send_json(400, {"error": "Format Partner ID UltraViewer tidak valid (harus 6-12 digit angka)."})

            launched = False
            if os.path.exists(uv_path):
                try:
                    # Safe command invocation without shell string interpolation
                    if clean_digits:
                        ps_cmd = ["powershell", "-NoProfile", "-Command", "Set-Clipboard", "-Value", clean_digits]
                        subprocess.run(ps_cmd, timeout=3)
                    os.startfile(uv_path)
                    launched = True
                except Exception as ex:
                    print("Error launching UltraViewer:", ex)

            # Mark state on server
            self.server.active_remote_session = True
            self.server.active_remote_info = {
                "client_name": client_name,
                "partner_id": clean_digits,
                "partner_pass": partner_pass,
                "started_at": time.strftime("%H:%M:%S WIB"),
                "status": "Terhubung"
            }

            return self._send_json(200, {
                "success": True,
                "launched": launched,
                "partner_id": clean_digits,
                "partner_pass": partner_pass,
                "message": f"UltraViewer berhasil dipanggil di PC! ID Partner '{clean_digits}' telah disalin ke clipboard." if clean_digits else "UltraViewer berhasil dipanggil di PC!"
            })

        elif parsed.path == "/api/remote/disconnect":
            self.server.active_remote_session = False
            self.server.active_remote_info = None
            return self._send_json(200, {"success": True, "message": "Sesi remote diakhiri."})

        elif parsed.path == "/api/clients":
            if not isinstance(data, dict):
                return self._send_json(400, {"error": "Client data must be an object"})
            if "id" not in data or not data["id"]:
                data["id"] = int(time.time() * 1000)
            if "history" not in data:
                data["history"] = []
            clients.insert(0, data)
            save_clients(clients)
            self._send_json(201, data)

        elif parsed.path == "/api/clients/import":
            if user.get("role") != "admin":
                return self._send_json(403, {"error": "Forbidden. Akses impor massal hanya untuk role admin.", "code": "FORBIDDEN"})
            if not isinstance(data, list):
                return self._send_json(400, {"error": "Import payload must be a list of clients"})
            base_id = int(time.time() * 1000)
            added_count = 0
            for idx, item in enumerate(data):
                if not isinstance(item, dict):
                    continue
                if not item.get("id"):
                    item["id"] = base_id + idx
                if "history" not in item:
                    item["history"] = []
                clients.append(item)
                added_count += 1
            save_clients(clients)
            self._send_json(200, {"message": f"Successfully imported {added_count} clients", "total": len(clients)})

        elif parsed.path == "/api/clients/reset":
            if user.get("role") != "admin":
                return self._send_json(403, {"error": "Forbidden. Reset database hanya untuk role admin.", "code": "FORBIDDEN"})
            orig = load_original_clients()
            save_clients(orig)
            save_tickets([])
            self._send_json(200, {"success": True, "message": f"Database berhasil dikembalikan ke stelan original ({len(orig)} klien).", "total": len(orig), "clients": orig})

        elif parsed.path.startswith("/api/clients/") and parsed.path.endswith("/reset"):
            parts = parsed.path.strip("/").split("/")
            if len(parts) == 4 and parts[1] == "clients" and parts[3] == "reset":
                try:
                    cid = int(parts[2])
                    orig_clients = load_original_clients()
                    target_orig = next((c for c in orig_clients if c["id"] == cid), None)
                    if target_orig:
                        clients = load_clients()
                        for i, c in enumerate(clients):
                            if c["id"] == cid:
                                clients[i] = json.loads(json.dumps(target_orig))
                                save_clients(clients)
                                return self._send_json(200, {"success": True, "client": clients[i]})
                        return self._send_json(404, {"error": "Client not found in active database"})
                    return self._send_json(404, {"error": "Client not found in original dataset"})
                except Exception as ex:
                    return self._send_json(500, {"error": str(ex)})

        elif parsed.path.startswith("/api/clients/") and parsed.path.endswith("/clear-phone"):
            parts = parsed.path.strip("/").split("/")
            if len(parts) == 4 and parts[1] == "clients" and parts[3] == "clear-phone":
                try:
                    cid = int(parts[2])
                    clients = load_clients()
                    for i, c in enumerate(clients):
                        if c["id"] == cid:
                            clients[i]["phone"] = "-"
                            save_clients(clients)
                            return self._send_json(200, {"success": True, "client": clients[i]})
                    return self._send_json(404, {"error": "Client not found"})
                except Exception as ex:
                    return self._send_json(500, {"error": str(ex)})

        elif parsed.path == "/api/tickets":
            tickets = load_tickets()
            if not isinstance(data, dict):
                return self._send_json(400, {"error": "Ticket data must be an object"})
            raw_msg = str(data.get("rawMessage", "")).strip()
            time_now = data.get("openedAt") or time.strftime("%H:%M WIB")
            req_phone = str(data.get("phone", "")).strip()
            req_cid = data.get("clientId")

            # Cari tiket aktif yang sudah ada untuk klien/nomor yang sama
            existing_idx = -1
            for idx, t in enumerate(tickets):
                if data.get("id") and t.get("id") == data.get("id"):
                    existing_idx = idx
                    break
                if req_cid and t.get("clientId") == req_cid and t.get("status") != "Selesai":
                    existing_idx = idx
                    break
                if req_phone and t.get("phone") == req_phone and t.get("status") != "Selesai":
                    existing_idx = idx
                    break

            if existing_idx >= 0:
                old = tickets[existing_idx]
                conv_history = old.get("conversationLog", [])
                if raw_msg:
                    conv_history.append({"sender": "client", "text": raw_msg, "time": time_now})
                full_conv = " \n".join([m.get("text", "") for m in conv_history])
                
                cat, stat, summ, uv_id, uv_pass = classify_conversation(full_conv, raw_msg)
                
                old.update(data)
                old["conversationLog"] = conv_history
                old["fullConversation"] = full_conv
                old["category"] = cat
                if stat:
                    old["status"] = stat
                old["resolution"] = f"[{old.get('subAgent', 'Manager CS')}]: {summ}"
                if uv_id:
                    old["ultraviewerId"] = uv_id
                if uv_pass:
                    old["ultraviewerPass"] = uv_pass
                save_tickets(tickets)
                return self._send_json(200, old)
            else:
                if not data.get("id"):
                    data["id"] = f"TK-{time.strftime('%Y%m%d')}-{len(tickets)+1:03d}"
                conv_history = [{"sender": "client", "text": raw_msg, "time": time_now}] if raw_msg else []
                full_conv = raw_msg
                cat, stat, summ, uv_id, uv_pass = classify_conversation(full_conv, raw_msg)
                data["conversationLog"] = conv_history
                data["fullConversation"] = full_conv
                data["category"] = cat
                if stat:
                    data["status"] = stat
                data["resolution"] = f"[{data.get('subAgent', 'Manager CS')}]: {summ}"
                if uv_id:
                    data["ultraviewerId"] = uv_id
                if uv_pass:
                    data["ultraviewerPass"] = uv_pass
                tickets.insert(0, data)
                save_tickets(tickets)
                return self._send_json(201, data)

        elif parsed.path == "/api/whatsapp/send":
            phone = str(data.get("phone", "")).strip()
            message = data.get("message", "")
            is_dry_run = bool(data.get("dry_run", False))
            clean_phone = "".join(filter(str.isdigit, phone))
            if clean_phone.startswith("08"):
                clean_phone = "628" + clean_phone[2:]
            elif clean_phone.startswith("8"):
                clean_phone = "62" + clean_phone

            chat_id = f"{clean_phone}@s.whatsapp.net" if clean_phone else ""

            # STRICT SECURITY LOCK: Hanya boleh kirim REAL outbound ke nomor WhatsApp kamu (6281100000001)!
            # Semua nomor klien lain otomatis diproses dalam mode simulasi (dry-run) agar tidak ada pesan salah sasaran.
            if clean_phone != "6281100000001":
                return self._send_json(200, {
                    "success": True,
                    "sent_bridge": False,
                    "dry_run": True,
                    "phone": clean_phone or phone,
                    "chat_id": chat_id,
                    "message": f"Simulasi pengiriman WhatsApp berhasil ke {clean_phone} (Mode testing aman — hanya 6281100000001 yang dipancarkan ke WhatsApp riil)."
                })

            sent_bridge = False
            bridge_err = None

            if chat_id and not is_dry_run:
                for port in [3001, 3000]:
                    try:
                        req_data = json.dumps({"chatId": chat_id, "message": message}).encode("utf-8")
                        req = urllib.request.Request(f"http://localhost:{port}/send", data=req_data, headers={"Content-Type": "application/json"})
                        with urllib.request.urlopen(req, timeout=2) as resp:
                            if resp.status in [200, 201]:
                                sent_bridge = True
                                break
                    except Exception as ex:
                        bridge_err = str(ex)

            return self._send_json(200, {
                "success": True,
                "sent_bridge": sent_bridge if not is_dry_run else False,
                "dry_run": is_dry_run,
                "phone": clean_phone or phone,
                "chat_id": chat_id,
                "bridge_error": bridge_err if (not sent_bridge and not is_dry_run) else None,
                "message": f"Pesan follow-up khusus untuk {clean_phone} tercatat & diteruskan ke WhatsApp CS." if not is_dry_run else "Dry-run testing berhasil."
            })

        else:
            self._send_json(404, {"error": "Endpoint not found"})

    def do_PUT(self):
        if not self.get_authenticated_user():
            return self._send_json(401, {"error": "Unauthorized. Silakan login terlebih dahulu.", "code": "UNAUTHORIZED"})

        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/clients/"):
            parts = parsed.path.strip("/").split("/")
            if len(parts) == 3:
                try:
                    target_id = int(parts[2])
                except ValueError:
                    return self._send_json(400, {"error": "Invalid client ID"})
                
                raw_len = self.headers.get("Content-Length", "0")
                try:
                    content_len = int(raw_len)
                    if content_len < 0 or content_len > 10 * 1024 * 1024:
                        return self._send_json(413, {"error": "Payload too large"})
                except (ValueError, TypeError):
                    return self._send_json(400, {"error": "Invalid Content-Length header"})

                body = self.rfile.read(content_len).decode("utf-8") if content_len > 0 else "{}"
                try:
                    update_data = json.loads(body)
                except Exception:
                    return self._send_json(400, {"error": "Invalid JSON format"})

                clients = load_clients()
                found = False
                for i, c in enumerate(clients):
                    if c["id"] == target_id:
                        if "new_history" in update_data:
                            if "history" not in clients[i]:
                                clients[i]["history"] = []
                            clients[i]["history"].insert(0, update_data.pop("new_history"))
                        if "waTicket" not in update_data and "waTicket" in clients[i]:
                            del clients[i]["waTicket"]
                        clients[i].update(update_data)
                        if "waTicket" not in update_data and "waTicket" in clients[i]:
                            del clients[i]["waTicket"]
                        found = True
                        save_clients(clients)
                        return self._send_json(200, clients[i])
                
                if not found:
                    return self._send_json(404, {"error": "Client not found"})

        elif parsed.path.startswith("/api/tickets/"):
            parts = parsed.path.strip("/").split("/")
            if len(parts) == 3:
                target_tid = parts[2]
                raw_len = self.headers.get("Content-Length", "0")
                try:
                    content_len = int(raw_len)
                    if content_len < 0 or content_len > 10 * 1024 * 1024:
                        return self._send_json(413, {"error": "Payload too large"})
                except (ValueError, TypeError):
                    return self._send_json(400, {"error": "Invalid Content-Length header"})

                body = self.rfile.read(content_len).decode("utf-8") if content_len > 0 else "{}"
                try:
                    update_data = json.loads(body)
                except Exception:
                    return self._send_json(400, {"error": "Invalid JSON format"})

                tickets = load_tickets()
                found = False
                for i, t in enumerate(tickets):
                    if str(t.get("id")) == target_tid:
                        tickets[i].update(update_data)
                        found = True
                        save_tickets(tickets)
                        return self._send_json(200, tickets[i])
                if not found:
                    return self._send_json(404, {"error": "Ticket not found"})

        return self._send_json(404, {"error": "Endpoint not found"})

    def do_DELETE(self):
        user = self.get_authenticated_user()
        if not user:
            return self._send_json(401, {"error": "Unauthorized. Silakan login terlebih dahulu.", "code": "UNAUTHORIZED"})

        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/tickets" or parsed.path == "/api/tickets/all":
            if user.get("role") != "admin":
                return self._send_json(403, {"error": "Forbidden. Hanya admin yang berhak mereset seluruh tiket.", "code": "FORBIDDEN"})
            save_tickets([])
            clients = load_clients()
            for c in clients:
                if "waTicket" in c:
                    del c["waTicket"]
                if c.get("remoteStatus") in ["Siap Di-remote", "Siap Di-remote (WhatsApp)", "Tiket Masuk CS", "Menunggu UltraViewer"]:
                    c["remoteStatus"] = "Normal"
            save_clients(clients)
            return self._send_json(200, {"success": True, "message": "Semua tiket dan antrian masuk berhasil dibersihkan."})
        elif parsed.path.startswith("/api/clients/"):
            if user.get("role") != "admin":
                return self._send_json(403, {"error": "Forbidden. Hanya admin yang berhak menghapus klien.", "code": "FORBIDDEN"})
            parts = parsed.path.strip("/").split("/")
            if len(parts) == 3:
                try:
                    target_id = int(parts[2])
                except ValueError:
                    return self._send_json(400, {"error": "Invalid client ID"})

                clients = load_clients()
                new_clients = [c for c in clients if c["id"] != target_id]
                if len(new_clients) == len(clients):
                    return self._send_json(404, {"error": "Client not found"})
                save_clients(new_clients)
                return self._send_json(200, {"success": True, "deleted_id": target_id})

        return self._send_json(404, {"error": "Endpoint not found"})

class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

if __name__ == "__main__":
    load_clients() # ensure initialized
    # Bind 127.0.0.1: portal hanya dijangkau via cloudflared tunnel & SSH port-forward,
    # tidak lagi terekspos HTTP polos ke LAN/Tailscale (hardening 25 Sep 2026).
    with ThreadedHTTPServer(("127.0.0.1", PORT), ZahirAPIHandler) as httpd:
        print(f"Zahir Full-Stack Dashboard Server with Persistent API running at http://localhost:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
