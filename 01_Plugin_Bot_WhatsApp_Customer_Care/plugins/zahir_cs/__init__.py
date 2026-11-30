import json
import re
import logging
import urllib.request
import urllib.error
import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
from typing import Any, Dict, Optional, Tuple
from tools.registry import tool_result, tool_error

logger = logging.getLogger("zahir_cs")

DASHBOARD_API = "http://localhost:8080/api"
LOCAL_DB_FILE = Path(r"/home/server/website_prototipe_zahir\clients.json")

def _get_wib_now() -> datetime.datetime:
    """Mengambil datetime real-time zona waktu WIB (Asia/Jakarta)."""
    try:
        return datetime.datetime.now(ZoneInfo("Asia/Jakarta"))
    except Exception:
        return datetime.datetime.now()

def _format_wib_text(dt: Optional[datetime.datetime] = None) -> str:
    """Format tanggal dan waktu dalam bahasa Indonesia yang lengkap dan rapi."""
    if dt is None:
        dt = _get_wib_now()
    hari_id = {
        'Monday': 'Senin', 'Tuesday': 'Selasa', 'Wednesday': 'Rabu',
        'Thursday': 'Kamis', 'Friday': 'Jumat', 'Saturday': 'Sabtu', 'Sunday': 'Minggu'
    }
    bulan_id = {
        1: 'Januari', 2: 'Februari', 3: 'Maret', 4: 'April', 5: 'Mei', 6: 'Juni',
        7: 'Juli', 8: 'Agustus', 9: 'September', 10: 'Oktober', 11: 'November', 12: 'Desember'
    }
    nama_hari = hari_id.get(dt.strftime('%A'), dt.strftime('%A'))
    nama_bulan = bulan_id.get(dt.month, dt.strftime('%B'))
    return f"{nama_hari}, {dt.day} {nama_bulan} {dt.year}, pukul {dt.strftime('%H:%M:%S')} WIB"

def _calculate_days_left(expiry_str: str, now_dt: datetime.datetime) -> Optional[int]:
    """Menghitung selisih hari jatuh tempo secara presisi dari tanggal server hari ini."""
    try:
        clean_exp = expiry_str.strip()[:10]
        exp_date = datetime.date.fromisoformat(clean_exp)
        today = now_dt.date()
        return (exp_date - today).days
    except Exception:
        return None

def _get_all_clients():
    # 1. Coba REST API dashboard lokal terlebih dahulu
    try:
        req = urllib.request.Request(f"{DASHBOARD_API}/clients", headers={"User-Agent": "ZahirCS-Bot"})
        with urllib.request.urlopen(req, timeout=3) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except Exception:
        pass

    # 2. Fallback baca langsung clients.json
    if LOCAL_DB_FILE.exists():
        try:
            with open(LOCAL_DB_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return []

def _update_client_record(client_id: int, updates: Dict[str, Any]):
    # 1. Coba REST API dashboard lokal terlebih dahulu
    try:
        body = json.dumps(updates).encode("utf-8")
        req = urllib.request.Request(
            f"{DASHBOARD_API}/clients/{client_id}",
            data=body,
            headers={"Content-Type": "application/json", "User-Agent": "ZahirCS-Bot"},
            method="PUT"
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except Exception:
        pass

    # 2. Fallback update file langsung
    if LOCAL_DB_FILE.exists():
        try:
            with open(LOCAL_DB_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
            for i, c in enumerate(data):
                if c["id"] == client_id:
                    data[i].update(updates)
                    with open(LOCAL_DB_FILE, "w", encoding="utf-8") as f_out:
                        json.dump(data, f_out, ensure_ascii=False, indent=2)
                    return data[i]
        except Exception:
            pass
    return None

CEK_WAKTU_SCHEMA = {
    "name": "cek_waktu_dan_tanggal_hari_ini",
    "description": "Mengecek hari, tanggal, bulan, tahun, dan jam real-time saat ini menurut waktu server resmi Zahir di zona waktu WIB (Asia/Jakarta). Gunakan tool ini jika pelanggan menanyakan hari apa sekarang, tanggal berapa hari ini, atau untuk memastikan waktu saat ini tanpa terpengaruh tanggal sesi awal.",
    "parameters": {
        "type": "object",
        "properties": {}
    }
}

CARI_KLIEN_SCHEMA = {
    "name": "cari_data_klien_zahir",
    "description": "Mencari data pelanggan Zahir pada database sistem internal berdasarkan nama PT/CV, nama PIC, nomor seri lisensi, atau nomor dongle. Mengembalikan informasi produk, jatuh tempo, sisa hari Customer Care yang dihitung otomatis dari tanggal server hari ini, dan status hak remote UltraViewer.",
    "parameters": {
        "type": "object",
        "properties": {
            "keyword": {
                "type": "string",
                "description": "Kata kunci pencarian, misalnya nama perusahaan (misal: 'Sumber Alam', 'Surya Cemerlang', 'Abbasy'), no seri (misal: 'ZH-STA-SBY-0001'), atau nomor dongle"
            }
        },
        "required": ["keyword"]
    }
}

INPUT_ULTRAVIEWER_SCHEMA = {
    "name": "input_kredensial_ultraviewer",
    "description": "Memasukkan ID dan Password UltraViewer yang diberikan pelanggan via chat WhatsApp ke dalam dashboard teknisi Zahir secara real-time, agar teknisi support dapat langsung melakukan remote aktivasi lisensi produk.",
    "parameters": {
        "type": "object",
        "properties": {
            "client_id": {
                "type": "integer",
                "description": "ID pelanggan pada database Zahir (didapatkan dari hasil pencarian cari_data_klien_zahir)"
            },
            "ultraviewer_id": {
                "type": "string",
                "description": "Your ID dari aplikasi UltraViewer pelanggan (misal: '91 495 729')"
            },
            "ultraviewer_pass": {
                "type": "string",
                "description": "Password dari aplikasi UltraViewer pelanggan (misal: 'qdy057')"
            },
            "nomor_telepon_pengirim": {
                "type": "string",
                "description": "Nomor WhatsApp pengirim chat (opsional, untuk memperbarui kontak klien yang sebelumnya kosong)"
            },
            "catatan": {
                "type": "string",
                "description": "Catatan singkat keluhan pelanggan (misal: 'Lisensi expired, kasir tidak bisa cetak faktur')",
                "default": "Kredensial diterima via WhatsApp CS"
            }
        },
        "required": ["client_id", "ultraviewer_id", "ultraviewer_pass"]
    }
}

TAUTKAN_NOMOR_SCHEMA = {
    "name": "tautkan_nomor_telepon_klien",
    "description": "Menautkan nomor WhatsApp pelanggan ke data perusahaan klien di database Zahir, sehingga di masa mendatang ketika nomor ini mengirim chat, bot langsung mengenali dan mengingat nama PT/CV/Tokonya.",
    "parameters": {
        "type": "object",
        "properties": {
            "client_id": {
                "type": "integer",
                "description": "ID pelanggan pada database Zahir (didapatkan dari hasil pencarian cari_data_klien_zahir)"
            },
            "nomor_telepon": {
                "type": "string",
                "description": "Nomor WhatsApp pelanggan yang ingin ditautkan (misal: '6281100000001')"
            }
        },
        "required": ["client_id", "nomor_telepon"]
    }
}

HAPUS_NOMOR_SCHEMA = {
    "name": "hapus_nomor_telepon_klien",
    "description": "Menghapus nomor WhatsApp yang tertaut pada data klien Zahir (mereset ke '-'), sehingga bot melupakan nomor HP ini dan tidak lagi mengenali nomor ini secara otomatis.",
    "parameters": {
        "type": "object",
        "properties": {
            "client_id": {
                "type": "integer",
                "description": "ID pelanggan pada database Zahir"
            }
        },
        "required": ["client_id"]
    }
}

CARI_PANDUAN_SCHEMA = {
    "name": "cari_panduan_dan_solusi_zahir",
    "description": "Mencari solusi troubleshooting teknis, error kasir, printer faktur, perbaikan database, login terkunci, atau panduan modul resmi dari dokumen dan buku panduan resmi Zahir.",
    "parameters": {
        "type": "object",
        "properties": {
            "kata_kunci": {
                "type": "string",
                "description": "Kata kunci permasalahan, misalnya: 'printer kasir error', 'database corrupted', 'user terkunci', 'driver dongle'"
            }
        },
        "required": ["kata_kunci"]
    }
}

CARI_BROSUR_SCHEMA = {
    "name": "cari_brosur_dan_katalog_zahir",
    "description": "Mencari brosur resmi, perbandingan fitur paket modul, edisi produk (Zahir 6 Desktop, Zahir 7 Enterprise, Zahir Online Cloud), dan daftar harga resmi produk Zahir dari dokumen brosur & katalog.",
    "parameters": {
        "type": "object",
        "properties": {
            "kata_kunci": {
                "type": "string",
                "description": "Kata kunci pencarian brosur/harga, misalnya: 'harga zahir online', 'fitur zahir enterprise', 'perbedaan desktop dan cloud', 'biaya customer care'"
            }
        },
        "required": ["kata_kunci"]
    }
}

KNOWLEDGE_DIR = Path(r"/home/server/website_prototipe_zahir\knowledge")
CLIENT_STATE_FILE = Path(r"/home/server/.hermes\profiles\zahir\client_subagent_states.json")

def _load_client_states() -> Dict[str, Any]:
    if CLIENT_STATE_FILE.exists():
        try:
            with open(CLIENT_STATE_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {}

def _save_client_states(states: Dict[str, Any]):
    try:
        with open(CLIENT_STATE_FILE, "w", encoding="utf-8") as f:
            json.dump(states, f, ensure_ascii=False, indent=2)
    except Exception:
        pass

def _get_client_subagent(phone: str) -> str:
    clean = "".join(filter(str.isdigit, str(phone)))
    states = _load_client_states()
    return states.get(clean, {}).get("current_agent", "triage")

def _set_client_subagent(phone: str, agent_role: str, note: str = ""):
    clean = "".join(filter(str.isdigit, str(phone)))
    if not clean:
        return
    states = _load_client_states()
    now_dt = _get_wib_now()
    states[clean] = {
        "current_agent": agent_role,
        "note": note,
        "updated_at": now_dt.strftime("%Y-%m-%d %H:%M:%S WIB")
    }
    _save_client_states(states)

def _route_message_to_subagent(sender_phone: str, msg_text: str, current_role: str) -> Tuple[str, str]:
    """Manager Agent Triage: menentukan sub-agent mana yang harus menangani pesan."""
    text_lower = msg_text.lower()

    clean_msg = _clean_user_message_text(msg_text)
    text_lower = clean_msg.lower()

    # 1. Pemicu Eskalasi ke Remote Specialist (2nd Line)
    has_uv = bool(re.search(r'(?:id|your id|id partner|partner id)[:\s]*([0-9\s]{8,12})', text_lower) or re.search(r'\b(\d{2,3}[\s.-]\d{3}[\s.-]\d{3})\b', clean_msg))
    escalation_keywords = [
        "remote", "remot", "buntu", "tetap error", "tetep error", "masih error", 
        "gagal terus", "ga bisa2", "gak bisa2", "tolong remote", "minta remote", 
        "bisa remote", "bantu remote", "remote aja", "masuk pc", "remot aja", "gak jalan"
    ]
    if has_uv or any(k in text_lower for k in escalation_keywords):
        return "remote", "Klien meminta bantuan remote teknisi langsung atau mengirim kredensial UltraViewer."

    # 2. Pemicu Support Specialist (1st-Line Troubleshooting, Panduan, Cara Pakai, Letak Menu)
    support_keywords = [
        "error", "rusak", "tidak bisa", "gak bisa", "ga bisa", "lupa password", "printer", 
        "cetak", "faktur", "kasir", "pos", "database", "corrupt", "bug", "hang", 
        "gimana caranya", "panduan", "cara mengatasi", "muncul pesan", "terkunci", 
        "dongle", "lampu mati", "gfix", "troubleshoot", "bantuan teknis",
        "alat bantu", "balance", "tidak seimbang", "ga balance", "gak balance", 
        "dimana", "di mana", "letak", "menu", "cara input", "cara pakai", 
        "cara benerin", "cara perbaiki", "gimana benerin", "tutup buku", "jurnal", 
        "posting", "rekonsiliasi", "saldo awal", "stok opname", "setting", "setup"
    ]
    if any(k in text_lower for k in support_keywords):
        return "support", "Pelanggan menanyakan kendala teknis, letak menu, atau panduan operasional aplikasi Zahir."

    # 3. Pemicu Sales Specialist (Konsultan Produk & Biaya)
    sales_keywords = [
        "harga", "biaya", "beli", "paket", "modul baru", "tambah user", 
        "lisensi baru", "upgrade", "katalog", "promo", "berapa ya", 
        "proforma", "invoice penawaran", "rekening", "penawaran renewal", "mau langganan", "order"
    ]
    is_complaint = any(k in text_lower for k in ["error", "rusak", "corrupt", "bug", "force close", "printer", "kasir", "alat bantu", "balance"])
    if any(k in text_lower for k in sales_keywords) and not is_complaint:
        return "sales", "Pelanggan menanyakan informasi harga, paket produk Zahir, modul tambahan, atau proforma invoice."

    # 4. Pertahankan state sebelumnya jika percakapan sedang berlangsung
    if current_role in ["sales", "support", "remote"]:
        return current_role, f"Melanjutkan alur percakapan dengan Sub-Agent {current_role.title()}."

    # 5. Default: Sambutan Resepsionis / CS Triage
    return "triage", "Sapaan awal / pertanyaan umum seputar layanan Zahir."

def _build_subagent_directive(agent_role: str, client_info: Optional[Dict[str, Any]], now_text: str) -> str:
    c_name = client_info.get("name", "Pelanggan") if client_info else "Pelanggan"
    c_prod = client_info.get("product", "Zahir Accounting") if client_info else "Zahir Accounting"
    c_cc = client_info.get("customerCare", False) if client_info else False
    days_left = _calculate_days_left(str(client_info.get("expiry", "-")), _get_wib_now()) if client_info else None
    cc_active = c_cc and (days_left is not None and days_left >= 0)

    if agent_role == "sales":
        return (
            f"[MANAGER AGENT — SUB-AGENT AKTIF: 🛍️ SUB-AGENT 1: KONSULTAN SALES & PRODUK (SELLER)]\n"
            f"Peran: Sales Specialist PT Zahir Internasional untuk {c_name}.\n"
            f"Fokus Tugas:\n"
            f"1. Tanyakan profil usaha pelanggan (bidang usaha, kebutuhan user/cabang, dan modul yang dicari).\n"
            f"2. Rekomendasikan edisi Zahir yang tepat dari katalog & brosur resmi (gunakan tool 'cari_brosur_dan_katalog_zahir' jika butuh rincian harga/fitur):\n"
            f"   - Zahir Small Business: Rp 5.000.000 (UKM dagang rintisan, pembukuan sederhana, HPP average, kontrol kas/bank).\n"
            f"   - Zahir Personal: Rp 10.000.000 (Jasa, periklanan, yayasan/nirlaba, project costing, penyusutan fixed asset).\n"
            f"   - Zahir Flexy Trade: Rp 10.000.000 (Perdagangan umum & distributor, stok lengkap FIFO/LIFO/Avg, nomor seri barang).\n"
            f"   - Zahir Standard: Rp 15.000.000 (Gabungan dagang + jasa + manufaktur/assembly, proyek bertingkat).\n"
            f"   - Zahir Enterprise: Rp 50.000.000 (Skala besar, alur PO/SO bertahap, multi-currency, multi-gudang, multi-satuan pecahan).\n"
            f"   - Zahir Online (Cloud): Simply Rp 999rb/th, Essential Rp 7jt/th, Pro Rp 9.5jt/th.\n"
            f"3. Berikan informasi yang ramah, santun, dan konsultatif. Jika pelanggan menanyakan cara pakai atau kendala teknis, jawab secara informatif atau biarkan sistem mengarahkan ke Support.\n"
        )
    elif agent_role == "support":
        return (
            f"[MANAGER AGENT — SUB-AGENT AKTIF: 🛠️ SUB-AGENT 2: TECHNICAL SUPPORT & PANDUAN APLIKASI (1ST-LINE)]\n"
            f"Peran: Technical Support 1st-Line Zahir untuk {c_name} (Produk: {c_prod}).\n"
            f"Fokus Tugas:\n"
            f"1. Berikan panduan teknis langkah demi langkah yang akurat dari buku panduan resmi (gunakan tool 'cari_panduan_dan_solusi_zahir').\n"
            f"   Aturan Navigasi Zahir 6 Desktop:\n"
            f"   - Menu bar paling atas: File | Setting | Tutup Buku | Alat Bantu | Window | Petunjuk.\n"
            f"   - Menu 'Alat Bantu' hanya muncul jika Data Keuangan (.GDB) sudah berhasil dibuka (tidak muncul di halaman depan 'Buka Data / Buat Data').\n"
            f"   - Jika neraca tidak seimbang / balance atau HPP salah: Buka menu Alat Bantu > Hitung Ulang Saldo Akun atau Hitung Ulang HPP.\n"
            f"2. Tuntun pelanggan mencoba 1-2 langkah mandiri yang jelas.\n"
            f"3. Jika pelanggan merasa kesulitan, buntu, atau meminta remote, katakan tim teknisi siap membantu via remote UltraViewer.\n"
        )
    elif agent_role == "remote":
        cc_str = "AKTIF (Berhak Remote Langsung)" if cc_active else "TIDAK AKTIF / EXPIRED (Wajib Email support@zahir.co.id)"
        return (
            f"[MANAGER AGENT — SUB-AGENT AKTIF: 💻 SUB-AGENT 3: REMOTE SPECIALIST & ESKALASI TEKNISI (2ND-LINE)]\n"
            f"Peran: Remote Specialist PT Zahir Internasional untuk {c_name} (Produk: {c_prod}).\n"
            f"Status Hak Remote Klien: {cc_str}.\n"
            f"Fokus Tugas:\n"
            f"1. Jika Customer Care AKTIF:\n"
            f"   - Pandu pelanggan membuka aplikasi UltraViewer di komputer Zahir-nya.\n"
            f"   - Minta sebutkan 'Your ID' dan 'Password'.\n"
            f"   - Begitu ID dan Password diterima, WAJIB panggil tool 'input_kredensial_ultraviewer' agar data langsung masuk ke dashboard teknisi.\n"
            f"2. Jika Customer Care TIDAK AKTIF / EXPIRED:\n"
            f"   - Sesuai standar operasional resmi, teknisi DILARANG melakukan remote langsung.\n"
            f"   - Arahkan permohonan tertulis via email ke support@zahir.co.id ATAU tawarkan perpanjangan paket Customer Care tahunan.\n"
        )
    else:
        return (
            f"[MANAGER AGENT — SUB-AGENT AKTIF: 🏢 RESEPSIONIS & CS TRIAGE ZAHIR]\n"
            f"Peran: Layanan Pelanggan Resmi PT Zahir Internasional untuk {c_name}.\n"
            f"Sambut pelanggan dengan ramah dan tanyakan apakah ada kendala operasional yang perlu dibantu atau konsultasi seputar produk & lisensi Zahir.\n"
        )

def _extract_relevant_snippets(content: str, kw: str, max_chars: int = 2500) -> str:
    """Mengambil bagian dokumen paling relevan terhadap kata kunci pertanyaan."""
    if len(content) <= max_chars:
        return content.strip()

    kw_lower = kw.lower()
    kw_tokens = [w.lower() for w in re.findall(r"\w{3,}", kw_lower)]

    sections = re.split(r"\n(?=#{1,4}\s|\f)", content)
    if len(sections) <= 1:
        sections = re.split(r"\n\s*\n", content)

    scored = []
    for sec in sections:
        sec_clean = sec.strip()
        if not sec_clean or len(sec_clean) < 30:
            continue
        sec_lower = sec_clean.lower()
        score = sum(1 for tok in kw_tokens if tok in sec_lower)
        if kw_lower in sec_lower:
            score += 10
        for ph in ["zahir online", "zahir 6", "zahir 7", "customer care", "pos", "printer", "database", "dongle"]:
            if ph in sec_lower and ph in kw_lower:
                score += 5
        if score > 0:
            scored.append((score, sec_clean))

    if not scored:
        return content[:max_chars].strip()

    scored.sort(key=lambda x: x[0], reverse=True)
    combined = []
    curr_len = 0
    for s, sec_text in scored:
        if curr_len + len(sec_text) > max_chars:
            break
        combined.append(sec_text)
        curr_len += len(sec_text)

    return "\n\n---\n\n".join(combined) if combined else scored[0][1][:max_chars]

def _get_pdf_pages_cached(pdf_path: Path) -> list:
    """Membaca isi file PDF dan menyimpannya di cache lokal agar pencarian instan dalam hitungan milidetik."""
    cache_file = pdf_path.with_name(f".cache_{pdf_path.stem}.json")
    if cache_file.exists():
        try:
            if cache_file.stat().st_mtime >= pdf_path.stat().st_mtime:
                with open(cache_file, "r", encoding="utf-8") as f:
                    return json.load(f)
        except Exception:
            pass

    try:
        import pypdf
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            reader = pypdf.PdfReader(str(pdf_path))
            data = []
            for idx, page in enumerate(reader.pages):
                txt = page.extract_text() or ""
                if txt.strip():
                    data.append({"page": idx + 1, "text": txt.strip()})
        with open(cache_file, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        return data
    except Exception as ex:
        logger.error(f"Gagal memproses PDF {pdf_path.name}: {ex}")
        return []

def _search_knowledge_documents(kw: str, doc_filter: Optional[str] = None) -> list:
    """Pencarian dokumen panduan teknis & brosur secara terpadu di folder knowledge."""
    if not KNOWLEDGE_DIR.exists():
        return []

    kw_lower = kw.lower().strip()
    kw_tokens = [w.lower() for w in re.findall(r"\w{3,}", kw_lower)]
    matches = []

    for fpath in KNOWLEDGE_DIR.glob("*"):
        if fpath.name.startswith("."):
            continue
        ext = fpath.suffix.lower()

        if ext in [".md", ".txt"]:
            try:
                content = fpath.read_text(encoding="utf-8", errors="ignore")
                score = sum(1 for tok in kw_tokens if tok in content.lower())
                if score > 0 or kw_lower in content.lower():
                    snippet = _extract_relevant_snippets(content, kw_lower)
                    matches.append({
                        "dokumen": fpath.name,
                        "tipe": "Buku Panduan / Brosur Markdown",
                        "skor": score,
                        "isi": snippet
                    })
            except Exception:
                pass

        elif ext == ".pdf":
            pages = _get_pdf_pages_cached(fpath)
            best_pages = []
            for p in pages:
                p_lower = p["text"].lower()
                p_score = sum(1 for tok in kw_tokens if tok in p_lower)
                if kw_lower in p_lower:
                    p_score += 5
                # Berikan sedikit penalti untuk halaman daftar isi (1-5) jika query bukan mencari daftar isi
                if p["page"] <= 5 and "daftar isi" not in kw_lower and p_score > 0:
                    p_score = max(1, p_score - 2)
                if p_score > 0:
                    best_pages.append((p_score, p["page"], p["text"]))

            if best_pages:
                best_pages.sort(key=lambda x: x[0], reverse=True)
                top_pages = best_pages[:2]
                total_pdf_score = sum(x[0] for x in top_pages)
                formatted_snippets = []
                for sc, pnum, ptext in top_pages:
                    formatted_snippets.append(f"📄 [Kutipan dari {fpath.name} — Halaman {pnum}]:\n{ptext[:1200]}")
                matches.append({
                    "dokumen": fpath.name,
                    "tipe": f"Dokumen PDF Resmi ({len(pages)} Halaman)",
                    "skor": total_pdf_score,
                    "isi": "\n\n---\n\n".join(formatted_snippets)
                })

    matches.sort(key=lambda x: x["skor"], reverse=True)
    return matches

def cari_panduan_handler(args: Dict[str, Any], **kwargs) -> str:
    kw = str(args.get("kata_kunci", "")).strip()
    if not kw:
        return tool_error("Harap masukkan kata kunci kendala yang ingin dicari panduannya.")

    matches = _search_knowledge_documents(kw)
    if not matches:
        return tool_result({
            "status": "not_found",
            "kata_kunci": kw,
            "message": f"Tidak ditemukan solusi spesifik untuk '{kw}'. Sarankan klien mencoba perbaikan umum atau tawarkan eskalasi remote UltraViewer."
        })

    return tool_result({
        "status": "found",
        "total_dokumen": len(matches),
        "hasil_panduan": matches[:3]
    })

def cari_brosur_handler(args: Dict[str, Any], **kwargs) -> str:
    kw = str(args.get("kata_kunci", "")).strip()
    if not kw:
        return tool_error("Harap masukkan kata kunci brosur, nama produk, atau fitur yang dicari.")

    matches = _search_knowledge_documents(kw)
    if not matches:
        return tool_result({
            "status": "not_found",
            "kata_kunci": kw,
            "message": f"Tidak ditemukan brosur spesifik untuk '{kw}'. Gunakan informasi umum katalog Zahir 6 Desktop, Zahir 7 Enterprise, atau Zahir Online Cloud."
        })

    return tool_result({
        "status": "found",
        "total_dokumen": len(matches),
        "informasi_produk": matches[:3]
    })

def cek_waktu_handler(args: Dict[str, Any], **kwargs) -> str:
    now_dt = _get_wib_now()
    hari_id = {
        'Monday': 'Senin', 'Tuesday': 'Selasa', 'Wednesday': 'Rabu',
        'Thursday': 'Kamis', 'Friday': 'Jumat', 'Saturday': 'Sabtu', 'Sunday': 'Minggu'
    }
    bulan_id = {
        1: 'Januari', 2: 'Februari', 3: 'Maret', 4: 'April', 5: 'Mei', 6: 'Juni',
        7: 'Juli', 8: 'Agustus', 9: 'September', 10: 'Oktober', 11: 'November', 12: 'Desember'
    }
    nama_hari = hari_id.get(now_dt.strftime('%A'), now_dt.strftime('%A'))
    nama_bulan = bulan_id.get(now_dt.month, now_dt.strftime('%B'))
    waktu_lengkap = f"{nama_hari}, {now_dt.day} {nama_bulan} {now_dt.year}, {now_dt.strftime('%H:%M:%S')} WIB"

    return tool_result({
        "status": "success",
        "hari_ini": nama_hari,
        "tanggal": f"{now_dt.day} {nama_bulan} {now_dt.year}",
        "jam": now_dt.strftime("%H:%M:%S WIB"),
        "waktu_lengkap": waktu_lengkap,
        "iso_date": now_dt.strftime("%Y-%m-%d"),
        "zona_waktu": "Asia/Jakarta (WIB, UTC+7)",
        "petunjuk": "Ini adalah waktu nyata saat ini di server. Gunakan ini sebagai acuan hari dan tanggal sekarang, abaikan tanggal lampau pada 'Conversation started' di awal sesi."
    })

def cari_data_klien_handler(args: Dict[str, Any], **kwargs) -> str:
    kw = str(args.get("keyword", "")).strip().lower()
    if not kw:
        return tool_error("Harap masukkan kata kunci pencarian nama PT, nomor seri, atau nomor dongle.")

    clients = _get_all_clients()
    if not clients:
        return tool_error("Database klien tidak dapat diakses saat ini. Pastikan dashboard server aktif.")

    now_dt = _get_wib_now()
    now_text = _format_wib_text(now_dt)

    matched = []
    for c in clients:
        name = str(c.get("name", "")).lower()
        raw_name = str(c.get("raw_name", "")).lower()
        serial = str(c.get("serial", "")).lower()
        dongle = str(c.get("dongle", "")).lower()
        pic = str(c.get("pic", "")).lower()
        phone = str(c.get("phone", "")).lower()

        if kw in name or kw in raw_name or kw in serial or kw in dongle or kw in pic or kw in phone:
            expiry_str = str(c.get("expiry", "-")).strip()
            days_left = _calculate_days_left(expiry_str, now_dt)
            has_cc = c.get("customerCare", False)
            cc_active = has_cc and (days_left is not None and days_left >= 0)

            if days_left is not None:
                if days_left < 0:
                    sisa_hari_str = f"Expired (Telah lewat {abs(days_left)} hari sejak {expiry_str})"
                elif days_left == 0:
                    sisa_hari_str = f"Jatuh tempo hari ini! ({expiry_str})"
                else:
                    sisa_hari_str = f"{days_left} hari lagi (Jatuh tempo: {expiry_str})"
            else:
                sisa_hari_str = expiry_str

            matched.append({
                "id": c.get("id"),
                "nama_perusahaan": c.get("name"),
                "produk": c.get("product"),
                "nomor_seri": c.get("serial"),
                "tipe_kunci": c.get("type"),
                "dongle_id": c.get("dongle"),
                "jatuh_tempo_cc": expiry_str,
                "sisa_waktu_layanan_cc": sisa_hari_str,
                "customer_care_aktif": cc_active,
                "hak_remote_ultraviewer": "BERHAK REMOTE" if cc_active else "TIDAK BERHAK REMOTE (Wajib Email support@zahir.co.id)",
                "biaya_renewal_tahunan": f"Rp {c.get('fee', 3500000):,}",
                "modul_terpasang": c.get("modules", [])[:6]
            })

    if not matched:
        return tool_result({
            "status": "not_found",
            "waktu_pemeriksaan": now_text,
            "message": f"Tidak ditemukan data pelanggan dengan kata kunci '{kw}'. Mohon pastikan nama PT atau nomor seri sudah benar."
        })

    return tool_result({
        "status": "found",
        "waktu_pemeriksaan_realtime": now_text,
        "total_cocok": len(matched),
        "data_pelanggan": matched[:5],
        "catatan_perhitungan": f"Status dan sisa hari Customer Care dihitung secara otomatis menurut waktu server ({now_text})."
    })

def input_ultraviewer_handler(args: Dict[str, Any], **kwargs) -> str:
    client_id = args.get("client_id")
    u_id = str(args.get("ultraviewer_id", "")).strip()
    u_pass = str(args.get("ultraviewer_pass", "")).strip()
    phone = str(args.get("nomor_telepon_pengirim", "")).strip()
    notes = str(args.get("catatan", "Kredensial diterima via WhatsApp CS")).strip()

    if not client_id or not u_id or not u_pass:
        return tool_error("Parameter client_id, ultraviewer_id, dan ultraviewer_pass wajib diisi.")

    clients = _get_all_clients()
    target_client = next((c for c in clients if c["id"] == int(client_id)), None)
    if not target_client:
        return tool_error(f"Klien dengan ID {client_id} tidak ditemukan.")

    now_dt = _get_wib_now()
    now_str = now_dt.strftime("%Y-%m-%d")
    time_str = now_dt.strftime("%H:%M WIB")

    updates = {
        "ultraviewerId": u_id,
        "ultraviewerPass": u_pass,
        "remoteStatus": f"⚡ Siap Di-remote (Dari WA - {time_str})",
        "pipeline": "Menunggu PO",
        "waTicket": {
            "status": "Siap Remote",
            "time": time_str,
            "timestamp": int(now_dt.timestamp() * 1000),
            "id": u_id,
            "pass": u_pass
        }
    }

    if phone and phone != "-" and (target_client.get("phone") == "-" or not target_client.get("phone")):
        clean_phone = "".join(filter(str.isdigit, phone))
        if clean_phone:
            updates["phone"] = clean_phone

    # Catat ke history klien
    history = target_client.get("history", [])
    history.insert(0, {
        "date": now_str,
        "tech": "WhatsApp CS Bot",
        "status": "Kredensial Masuk",
        "note": f"ID UltraViewer {u_id} otomatis masuk dari WhatsApp CS ({time_str}). {notes}"
    })
    updates["history"] = history

    res = _update_client_record(int(client_id), updates)
    if res is None:
        return tool_error("Gagal mengupdate database dashboard Zahir.")

    return tool_result({
        "status": "success",
        "waktu_masuk": f"{now_str} {time_str}",
        "client_name": target_client.get("name"),
        "ultraviewer_id": u_id,
        "remote_status": "Siap Di-remote",
        "message": f"Kredensial UltraViewer untuk {target_client.get('name')} berhasil disinkronkan ke Dashboard Zahir. Teknisi support dapat langsung melakukan remote."
    })

def _analyze_incoming_issue(msg_text: str) -> Tuple[str, str, str, Optional[str], Optional[str]]:
    """Menganalisis isi pesan chat masuk dari pelanggan dan mengklasifikasikan masalahnya:
    Returns: (kategori_tiket, status_tiket, ringkasan_analisis, ultraviewer_id, ultraviewer_pass)
    """
    text_lower = str(msg_text).lower()
    uv_id = None
    uv_pass = None

    # 1. Deteksi ID & Password UltraViewer jika ada
    m_id = re.search(r'(?:id|your id|id partner|partner id)[:\s]*([0-9\s]{8,12})', text_lower)
    if m_id:
        uv_id = re.sub(r'\s+', ' ', m_id.group(1).strip())
    else:
        m_id_raw = re.search(r'\b(\d{2,3}[\s.-]\d{3}[\s.-]\d{3})\b', msg_text)
        if m_id_raw:
            uv_id = m_id_raw.group(1).strip()

    m_pass = re.search(r'(?:pass|password|pw|pasword)[:\s]*([a-zA-Z0-9]{4,12})', text_lower)
    if m_pass:
        uv_pass = m_pass.group(1).strip()

    # 2. Klasifikasi Kategori Masalah Cerdas
    # A. Reinstal PC / Pindah Komputer (Aktivasi Ulang)
    if any(k in text_lower for k in [
        "reinstal", "re-instal", "install ulang", "instal ulang", "habis diinstal", 
        "habis install", "habis diinstall", "ganti pc", "ganti laptop", "ganti komputer", 
        "format pc", "pindah pc", "pindah laptop", "komputer baru", "laptop baru"
    ]):
        category = "Reinstal PC & Permohonan Aktivasi"
        status = "Siap Remote" if uv_id else "Menunggu Teknisi"
        summary = "Klien membutuhkan aktivasi ulang software Zahir setelah komputer/laptop diinstal ulang atau diganti baru."

    # B. Kredensial UltraViewer Siap / Permintaan Remote
    elif uv_id or any(k in text_lower for k in ["remotin", "tolong remote", "minta remote", "bisa remote", "bantu remote"]):
        category = "Bantuan Remote UltraViewer (Kendala Operasional)"
        status = "Siap Remote" if uv_id else "Menunggu Teknisi"
        summary = f"Klien meminta bantuan remote teknisi via UltraViewer (ID: {uv_id or 'Standby'}, Pass: {uv_pass or '-'})."

    # C. Lisensi Expired / Perpanjangan Customer Care
    elif any(k in text_lower for k in ["customer care habis", "cc habis", "langganan habis", "renewal", "perpanjang", "expired", "kadaluarsa", "lisensi habis", "masa aktif habis"]):
        category = "Lisensi Expired / Perpanjangan Customer Care"
        status = "Menunggu Teknisi"
        summary = "Masa aktif Customer Care atau lisensi tahunan Zahir telah kedaluwarsa dan membutuhkan perpanjangan/aktivasi."

    # D. Error Pembukuan & Neraca Tidak Seimbang
    elif any(k in text_lower for k in ["neraca", "balance", "tidak seimbang", "ga balance", "gak balance", "selisih saldo", "hitung ulang saldo", "hitung ulang hpp", "alat bantu"]):
        category = "Error Pembukuan / Neraca Tidak Seimbang"
        status = "Kendala Teknis"
        summary = "Klien mengalami kendala neraca tidak seimbang, selisih perhitungan saldo akun, atau perbaikan data transaksi."

    # E. Kerusakan Database & File Data (.GDB)
    elif any(k in text_lower for k in ["database", "corrupt", "gfix", "firebird", "cannot open", "file rusak", "force close", "crash", "tidak bisa buka data"]):
        category = "Kerusakan Database & File Data (.GDB)"
        status = "Kendala Teknis"
        summary = "Database Zahir mengalami corrupt, crash saat dibuka, atau kendala service database Firebird."

    # F. Kendala Hardware / Kasir POS & Printer
    elif any(k in text_lower for k in ["printer", "struk", "kasir", "drawer", "laci uang", "barcode", "scanner", "pos", "dongle"]):
        category = "Kendala Hardware / Kasir POS & Printer"
        status = "Kendala Teknis"
        summary = "Kendala operasional kasir, printer struk nota tidak mencetak, atau perangkat scanner/dongle."

    # G. Konsultasi Sales & Tambahan Modul
    elif any(k in text_lower for k in ["harga", "biaya", "beli", "paket", "modul", "tambah user", "lisensi baru", "upgrade", "promo", "proforma", "supermarket", "kelontong", "toko baru"]):
        category = "Konsultasi Produk Baru / Tambahan Modul (Sales)"
        status = "Follow Up Sales"
        summary = "Klien berkonsultasi mengenai kebutuhan software baru, penambahan user/modul kasir, atau estimasi harga."

    # H. Akses Login / Lupa Password
    elif any(k in text_lower for k in ["lupa password", "password salah", "user terkunci", "login gagal", "user id", "reset password"]):
        category = "Akses Login / Reset Password User"
        status = "Menunggu Teknisi"
        summary = "Kendala login pengguna, lupa password akun administrator, atau user masih terdeteksi aktif login."

    # I. Troubleshooting Umum (Kirim Screenshot / Panduan)
    elif any(k in text_lower for k in ["[image received]", "screenshot", "tangkapan layar", "gambar"]):
        category = "Troubleshooting & Kendala Operasional"
        status = "Menunggu Teknisi"
        summary = "Klien mengirimkan tangkapan layar kendala teknis dan menunggu pengecekan lebih lanjut oleh tim support."

    else:
        category = "Pertanyaan Layanan & Panduan CS"
        status = "Menunggu Teknisi"
        clean_snip = re.sub(r'\[Reaction:.*?\]', 'Konfirmasi chat selesai', str(msg_text))
        summary = f"Klien menanyakan panduan operasional layanan Zahir: \"{clean_snip[:70]}\""

    return category, status, summary, uv_id, uv_pass

CLIENT_STOP_WORDS = {
    'pt', 'cv', 'ud', 'toko', 'tk', 'bpk', 'ibu', 'tbk', 'corp', 'inc', 'ltd',
    'jaya', 'mandiri', 'makmur', 'abadi', 'utama', 'prima', 'bersama', 'sejahtera',
    'anugerah', 'sentosa', 'karya', 'indonesia', 'sukses', 'bintang', 'selaras',
    'mitra', 'zahir', 'accounting', 'dan', 'yang', 'di', 'ke', 'dari', 'ini', 'itu',
    'ada', 'mau', 'halo', 'selamat', 'pagi', 'siang', 'sore', 'malam', 'min', 'saya',
    'kami', 'perusahaan', 'kantor', 'admin', 'bisa', 'tolong', 'bantu', 'lisensi',
    'aplikasi', 'error', 'tanya', 'kendala',
    'buku', 'tutup', 'alat', 'bantu', 'menu', 'file', 'setting', 'settings', 'pos',
    'kasir', 'kelontong', 'supermarket', 'warung', 'usaha', 'dagang', 'jasa',
    'komputer', 'laptop', 'printer', 'cetak', 'faktur', 'invoice', 'data', 'keuangan',
    'program', 'software', 'sistem', 'saldo', 'stok', 'barang', 'harga', 'biaya'
}

def _clean_user_message_text(raw_text: str) -> str:
    """Membersihkan pesan dari metadata reply/quoted WhatsApp dan tag server agar tidak mengacaukan router."""
    cleaned = re.sub(r'\[Replying to:.*?\]\s*', '', str(raw_text), flags=re.DOTALL)
    cleaned = re.sub(r'\[Waktu Server:.*?\]\s*', '', cleaned)
    cleaned = re.sub(r'\[MANAGER AGENT.*?\]\s*', '', cleaned, flags=re.DOTALL)
    cleaned = re.sub(r'\[Identitas Klien.*?\]\s*', '', cleaned)
    cleaned = re.sub(r'\[Ingatan Identitas.*?\]\s*', '', cleaned)
    if '[Pesan Pengirim]:' in cleaned:
        cleaned = cleaned.split('[Pesan Pengirim]:')[-1]
    return cleaned.strip()

def _find_client_by_phone(phone: str, clients: Optional[list] = None) -> Optional[Dict[str, Any]]:
    """Mencari data klien yang memiliki nomor telepon sesuai."""
    clean = "".join(filter(str.isdigit, str(phone)))
    clean_short = clean.lstrip("62").lstrip("0")
    if not clean_short or len(clean_short) < 5:
        return None
    if clients is None:
        clients = _get_all_clients()
    for c in clients:
        c_phone = "".join(filter(str.isdigit, str(c.get("phone", ""))))
        if c_phone and c_phone != "-" and c_phone.lstrip("62").lstrip("0") == clean_short:
            return c
    return None

def _match_client_by_name_or_serial(msg_text: str, clients: list) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """Menganalisis teks pesan dan mendeteksi apakah klien menyebutkan nama PT/CV/Toko atau nomor serial."""
    clean_msg = _clean_user_message_text(msg_text)
    text_clean = clean_msg.lower()

    if not text_clean or len(text_clean) < 4:
        return None, None

    # 1. Serial / Dongle
    for c in clients:
        serial = c.get('serial', '').lower().strip()
        if serial and len(serial) > 5 and serial in text_clean:
            return c, 'serial'
        dongle = c.get('dongle', '').lower().strip()
        if dongle and dongle != '-' and len(dongle) > 4 and dongle in text_clean:
            return c, 'dongle'

    # Hanya cocokkan nama perusahaan jika ada indikasi perkenalan diri secara eksplisit
    has_intro = any(k in text_clean for k in ['dari', 'pt', 'cv', 'ud', 'toko', 'nama pt', 'nama toko', 'perusahaan kami', 'kantor kami'])

    # 2. Exact full name
    for c in clients:
        name = c.get('name', '').lower().strip()
        if len(name) >= 8 and (name in text_clean if has_intro else f" {name} " in f" {text_clean} "):
            return c, 'exact_name'
        raw_name = c.get('raw_name', '').lower().strip()
        if len(raw_name) >= 8 and (raw_name in text_clean if has_intro else f" {raw_name} " in f" {text_clean} "):
            return c, 'raw_name'

    # 3. Core name & Distinctive tokens (hanya jika ada indikasi perkenalan)
    if has_intro:
        for c in clients:
            core = re.sub(r'^(pt|cv|ud|toko|tk|bpk|ibu)\.?\s+', '', c.get('name', '').lower()).strip()
            if len(core) >= 6 and core not in CLIENT_STOP_WORDS and core in text_clean:
                return c, 'core_name'

        text_words = set(re.findall(r'[a-z0-9]{4,}', text_clean)) - CLIENT_STOP_WORDS
        candidates = []
        for c in clients:
            c_words = set(re.findall(r'[a-z0-9]{4,}', c.get('name', '').lower())) - CLIENT_STOP_WORDS
            common = c_words & text_words
            if len(common) >= 2 or (len(common) == 1 and len(list(common)[0]) >= 6):
                candidates.append((len(common), max(len(w) for w in common), c))

        if candidates:
            candidates.sort(key=lambda x: (x[0], x[1]), reverse=True)
            if len(candidates) == 1 or candidates[0][0] > candidates[1][0] or candidates[0][1] > candidates[1][1]:
                return candidates[0][2], 'distinctive_token'

    return None, None

def _link_phone_to_client(client_id: int, phone: str) -> Optional[Dict[str, Any]]:
    """Menautkan nomor HP ke data klien dan membersihkannya dari klien lain jika sebelumnya tertaut."""
    clean = "".join(filter(str.isdigit, str(phone)))
    if clean.startswith("08"):
        clean = "628" + clean[2:]
    elif clean.startswith("8"):
        clean = "62" + clean
    if not clean or len(clean) < 8:
        return None

    clients = _get_all_clients()
    target = None
    for c in clients:
        c_phone = "".join(filter(str.isdigit, str(c.get("phone", ""))))
        if c_phone and c_phone == clean and c.get("id") != client_id:
            _update_client_record(c["id"], {"phone": "-"})
        if c.get("id") == client_id:
            target = c

    if target:
        return _update_client_record(client_id, {"phone": clean})
    return None

def _unlink_phone_from_client(client_id: int) -> Optional[Dict[str, Any]]:
    """Menghapus nomor HP dari data klien (mereset ke '-')."""
    return _update_client_record(client_id, {"phone": "-"})

def tautkan_nomor_handler(args: Dict[str, Any], **kwargs) -> str:
    client_id = args.get("client_id")
    phone = str(args.get("nomor_telepon", "")).strip()
    if not client_id or not phone:
        return tool_error("Parameter client_id dan nomor_telepon wajib diisi.")

    updated = _link_phone_to_client(int(client_id), phone)
    if not updated:
        return tool_error(f"Gagal menautkan nomor telepon ke klien ID {client_id}. Pastikan ID klien benar.")

    return tool_result({
        "status": "success",
        "client_id": client_id,
        "client_name": updated.get("name"),
        "phone": updated.get("phone"),
        "message": f"Nomor WhatsApp {updated.get('phone')} berhasil ditautkan ke {updated.get('name')}. Bot akan otomatis mengingat perusahaan ini saat nomor ini mengirim chat kembali."
    })

def hapus_nomor_handler(args: Dict[str, Any], **kwargs) -> str:
    client_id = args.get("client_id")
    if not client_id:
        return tool_error("Parameter client_id wajib diisi.")

    updated = _unlink_phone_from_client(int(client_id))
    if not updated:
        return tool_error(f"Gagal menghapus nomor telepon klien ID {client_id}.")

    return tool_result({
        "status": "success",
        "client_id": client_id,
        "client_name": updated.get("name"),
        "message": f"Nomor WhatsApp pada {updated.get('name')} berhasil dihapus. Bot tidak lagi mengaitkan nomor tersebut ke perusahaan ini."
    })

def _match_client_from_inbound(sender_phone: str, msg_text: str) -> Optional[Dict[str, Any]]:
    """Mencari apakah pengirim chat cocok dengan data klien di database clients.json"""
    clients = _get_all_clients()
    if not clients:
        return None

    # 1. Cek kecocokan nomor telepon jika ada
    c_by_phone = _find_client_by_phone(sender_phone, clients)
    if c_by_phone:
        return c_by_phone

    # 2. Cek kecocokan nama perusahaan atau nomor serial di dalam teks pesan
    c_by_text, _ = _match_client_by_name_or_serial(msg_text, clients)
    return c_by_text

def _resolve_phone_from_sender(sender_id: str) -> str:
    """Menerjemahkan identitas WhatsApp pengirim (termasuk format LID) ke nomor telepon nyata."""
    clean = "".join(filter(str.isdigit, str(sender_id)))
    session_dir = Path(r"/home/server/.hermes\profiles\zahir\whatsapp\session")
    if "@lid" in str(sender_id) or len(clean) > 13:
        lid_file = session_dir / f"lid-mapping-{clean}_reverse.json"
        if lid_file.exists():
            try:
                with open(lid_file, "r", encoding="utf-8") as f:
                    val = json.load(f)
                    if val and str(val).isdigit():
                        return str(val)
            except Exception:
                pass
    if clean.startswith("08"):
        return "628" + clean[2:]
    elif clean.startswith("8"):
        return "62" + clean
    return clean

def _record_inbound_issue_to_dashboard(sender_phone: str, msg_text: str) -> Dict[str, Any]:
    """Menganalisis pesan masuk dari klien dan otomatis mencatat tiket permasalahan ke dashboard portal."""
    category, status, summary, uv_id, uv_pass = _analyze_incoming_issue(msg_text)
    clean_phone = _resolve_phone_from_sender(sender_phone)
    matched_client = _match_client_from_inbound(clean_phone, msg_text)

    now_dt = _get_wib_now()
    today_str = now_dt.strftime("%Y-%m-%d")
    time_str = now_dt.strftime("%H:%M WIB")

    import random
    ticket_id = f"TK-{now_dt.strftime('%Y%m%d')}-{random.randint(100, 999)}"

    client_id = matched_client.get("id") if matched_client else None
    client_name = matched_client.get("name") if matched_client else f"Klien WhatsApp (+{clean_phone})"
    pic_name = matched_client.get("pic") if (matched_client and matched_client.get("pic") != "-") else f"Kontak WhatsApp (+{clean_phone})"
    product_name = matched_client.get("product") if matched_client else "Zahir Accounting 6"
    serial_num = matched_client.get("serial") if matched_client else "-"

    cur_agent = _get_client_subagent(clean_phone)
    routed_agent, route_note = _route_message_to_subagent(clean_phone, msg_text, cur_agent)
    _set_client_subagent(clean_phone, routed_agent, route_note)

    agent_labels = {
        "sales": "Sub-Agent 1: Sales & Renewal",
        "support": "Sub-Agent 2: Technical Support",
        "remote": "Sub-Agent 3: Remote Specialist",
        "triage": "Manager CS Triage"
    }
    subagent_name = agent_labels.get(routed_agent, "Manager CS")

    ticket_data = {
        "id": ticket_id,
        "clientId": client_id,
        "clientName": client_name,
        "pic": pic_name,
        "phone": clean_phone,
        "product": product_name,
        "serial": serial_num,
        "category": category,
        "subAgent": subagent_name,
        "ultraviewerId": uv_id or (matched_client.get("ultraviewerId") if matched_client else "-") or "-",
        "openedAt": time_str,
        "closedAt": None,
        "date": today_str,
        "status": status,
        "tech": f"{subagent_name} (Silent Mode)",
        "resolution": f"[{subagent_name}]: {summary} | Pesan Klien: \"{msg_text}\"",
        "botFollowUp": "Hening (Bot Silent Mode — Tidak Membalas Klien)",
        "botFollowUpMsg": "",
        "rawMessage": msg_text
    }

    # 1. Simpan ke /api/tickets
    try:
        req_data = json.dumps(ticket_data).encode("utf-8")
        req = urllib.request.Request("http://localhost:8080/api/tickets", data=req_data, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=3) as resp:
            pass
    except Exception as e:
        logger.error(f"Gagal mengirim tiket ke backend dashboard: {e}")

    # 2. Jika cocok dengan data klien di clients.json, pasang waTicket dan update history
    if client_id:
        try:
            updates = {
                "remoteStatus": "Siap Di-remote (WhatsApp)" if uv_id else "Tiket Masuk CS",
                "waTicket": {
                    "status": status,
                    "time": time_str,
                    "timestamp": int(now_dt.timestamp() * 1000),
                    "id": uv_id or matched_client.get("ultraviewerId") or "-",
                    "pass": uv_pass or matched_client.get("ultraviewerPass") or "-",
                    "problem": summary,
                    "rawMessage": msg_text
                }
            }
            if uv_id:
                updates["ultraviewerId"] = uv_id
            if uv_pass:
                updates["ultraviewerPass"] = uv_pass
            if clean_phone and (matched_client.get("phone") == "-" or not matched_client.get("phone")):
                updates["phone"] = clean_phone

            history = matched_client.get("history", [])
            history.insert(0, {
                "date": today_str,
                "tech": "WhatsApp CS (Silent Mode)",
                "status": "Tiket Masuk Dianalisis",
                "note": f"Pesan masuk dianalisis: {summary} ({time_str})"
            })
            updates["history"] = history
            _update_client_record(int(client_id), updates)
        except Exception as e:
            logger.error(f"Gagal mengupdate record klien: {e}")

    return ticket_data

def pre_gateway_dispatch_hook(**kwargs) -> Optional[Dict[str, Any]]:
    """Hook yang berjalan otomatis pada SETIAP pesan masuk di gateway WhatsApp.
    1. Filter Pengirim: Hanya merespon pesan dari nomor WhatsApp pemilik (6281100000001 / LID).
       Untuk pesan dari Client/Orang lain:
       - Sistem otomatis menganalisis pesan keluhan (kategori, ringkasan kendala, identitas PT, UltraViewer ID).
       - Otomatis memasukkan tiket hasil analisis ke dashboard Zahir (tickets.json & clients.json).
       - PASTIKAN BOT 100% DIAM TOTAL & TIDAK MENJAWAB CLIENT SAMA SEKALI (action: skip).
    2. Auto-Reset Sesi Tengah Malam (00:00 WIB) / Idle Lama (>12 Jam):
       Jika chat terakhir terjadi pada hari kemarin (melewati pukul 00:00 WIB) atau sudah lebih dari 12 jam tidak ada chat,
       sesi otomatis di-reset ke sesi baru layaknya /new, sehingga bot menyapa pelanggan seperti sesi awal.
    3. Waktu Dinamis: Menyisipkan penanda waktu server real-time terkini sehingga bot selalu tahu hari dan tanggal
       hari ini tanpa perlu menjalankan perintah /new."""
    event = kwargs.get("event")
    if not event:
        return None

    # Filter Whitelist: Hanya merespon nomor pemilik (WhatsApp Phone & LID)
    source = getattr(event, "source", None)
    clean_phone = "6281100000001"
    if source:
        sender_id = getattr(source, "user_id", "") or getattr(source, "chat_id", "") or ""
        clean_sender = "".join(filter(str.isdigit, sender_id))
        resolved = _resolve_phone_from_sender(sender_id)
        if resolved:
            clean_phone = resolved

        # Nomor WhatsApp pemilik & LID resmi dari akunmu (6281100000001 / 10000000000001)
        is_allowed = False
        if clean_sender in {"6281100000001", "0811-0000-0001", "10000000000001"} or clean_sender.endswith("81100000001"):
            is_allowed = True
        else:
            try:
                from gateway.whatsapp_identity import expand_whatsapp_aliases
                aliases = expand_whatsapp_aliases(sender_id)
                if aliases and ("6281100000001" in aliases or "10000000000001" in aliases):
                    is_allowed = True
            except Exception:
                pass

        # JIKA BUKAN NOMOR/LID KAMU (PESAN DARI CLIENT/ORANG ASING):
        if not is_allowed:
            raw_client_text = str(event.text).strip() if getattr(event, "text", None) else ""
            if raw_client_text:
                try:
                    _record_inbound_issue_to_dashboard(clean_sender or sender_id, raw_client_text)
                    logger.info(f"[Zahir Silent Mode]: Pesan klien dari {clean_sender} berhasil dianalisis dan dimasukkan ke dashboard. Bot tetap diam.")
                except Exception as ex:
                    logger.error(f"[Zahir Silent Mode]: Error menganalisis pesan klien: {ex}")

            # JANGAN MENJAWAB CLIENT SAMA SEKALI: Drop pesan secara hening!
            return {
                "action": "skip",
                "reason": f"client_issue_analyzed_and_saved_to_dashboard_silent_drop_{clean_sender}"
            }

    # Auto-Reset Sesi jika berganti hari (melewati jam 00:00 WIB tengah malam) atau jeda chat > 12 jam
    gateway = kwargs.get("gateway")
    session_store = kwargs.get("session_store")
    if gateway and session_store and source:
        try:
            session_key = gateway._session_key_for_source(source) if hasattr(gateway, "_session_key_for_source") else None
            if not session_key and getattr(source, "chat_id", None):
                session_key = f"whatsapp:{source.chat_id}"
            
            if session_key:
                entry = getattr(session_store, "_entries", {}).get(session_key)
                if entry and getattr(entry, "updated_at", None):
                    last_dt = entry.updated_at
                    if last_dt.tzinfo is None:
                        last_dt = last_dt.replace(tzinfo=datetime.timezone.utc)
                    tz_wib = ZoneInfo("Asia/Jakarta")
                    last_wib = last_dt.astimezone(tz_wib)
                    now_wib = datetime.datetime.now(tz_wib)

                    is_new_day = now_wib.date() > last_wib.date()
                    idle_hours = (now_wib - last_wib).total_seconds() / 3600.0

                    if is_new_day or idle_hours >= 12.0:
                        session_store.reset_session(session_key)
                        if hasattr(gateway, "_clear_conversation_scope"):
                            gateway._clear_conversation_scope(session_key, reason="daily_auto_reset")
                        if hasattr(gateway, "_evict_cached_agent"):
                            gateway._evict_cached_agent(session_key)
        except Exception:
            pass

    if not getattr(event, "text", None):
        return None

    raw_text = str(event.text).strip()

    # Perintah /new atau new manual dari nomor pemilik:
    # Lakukan reset total sesi, bersihkan cache percakapan, dan teruskan sebagai /new murni
    if raw_text.lower() in ["/new", "new", "/reset", "reset"]:
        gateway = kwargs.get("gateway")
        session_store = kwargs.get("session_store")
        if gateway and session_store and source:
            try:
                session_key = gateway._session_key_for_source(source) if hasattr(gateway, "_session_key_for_source") else f"agent:main:whatsapp:dm:6281100000001"
                if hasattr(session_store, "reset_session"):
                    session_store.reset_session(session_key)
                if hasattr(gateway, "_clear_conversation_scope"):
                    gateway._clear_conversation_scope(session_key, reason="owner_manual_reset")
                if hasattr(gateway, "_evict_cached_agent"):
                    gateway._evict_cached_agent(session_key)
                logger.info(f"[Zahir Reset]: Sesi {session_key} berhasil direset total oleh pemilik.")
            except Exception as ex:
                logger.error(f"[Zahir Reset]: Gagal mereset sesi: {ex}")

        return {
            "action": "rewrite",
            "text": "/new"
        }

    # Jangan ubah slash commands lain agar dispatch bawaan hermes tetap berjalan normal
    if raw_text.startswith("/"):
        return None

    now_text = _format_wib_text()
    time_prefix = f"[Waktu Server: {now_text}]\n"

    # Periksa identitas klien dari nomor pengirim dan isi pesan
    client_ctx = ""
    clients = _get_all_clients()
    now_dt = _get_wib_now()

    # 1. Cek apakah pesan menyebutkan nama PT/CV/Toko atau nomor serial lisensi
    matched_client, match_type = _match_client_by_name_or_serial(raw_text, clients)

    if matched_client:
        cid = matched_client.get("id")
        c_name = matched_client.get("name")
        # Otomatis tautkan nomor WhatsApp pengirim ke database klien ini
        updated_c = _link_phone_to_client(cid, clean_phone)
        if updated_c:
            matched_client = updated_c

        days_left = _calculate_days_left(str(matched_client.get("expiry", "-")), now_dt)
        cc_active = matched_client.get("customerCare", False) and (days_left is not None and days_left >= 0)
        days_str = f"{days_left} hari lagi" if (days_left is not None and days_left > 0) else ("Expired" if (days_left is not None and days_left < 0) else "Hari ini")

        client_ctx = (
            f"[Identitas Klien Terdeteksi & Otomatis Tersimpan]: Pengirim chat (nomor WA +{clean_phone}) "
            f"telah teridentifikasi dan OTOMATIS TERSIMPAN ke database sebagai '{c_name}' (ID: {cid}, PIC: {matched_client.get('pic', '-')}, "
            f"Produk: {matched_client.get('product')}, No Seri: {matched_client.get('serial')}, Status Customer Care: {'Aktif (' + days_str + ')' if cc_active else 'Tidak Aktif / Expired'}). "
            f"Kamu sekarang SUDAH MENGINGAT nama perusahaan ini. Sambut pelanggan dengan ramah dan profesional sebagai perwakilan resmi dari {c_name}!]\n"
        )
    else:
        # 2. Cek apakah nomor WhatsApp ini sudah pernah tersimpan sebelumnya di database
        existing_client = _find_client_by_phone(clean_phone, clients)
        if existing_client:
            cid = existing_client.get("id")
            c_name = existing_client.get("name")
            days_left = _calculate_days_left(str(existing_client.get("expiry", "-")), now_dt)
            cc_active = existing_client.get("customerCare", False) and (days_left is not None and days_left >= 0)
            days_str = f"{days_left} hari lagi" if (days_left is not None and days_left > 0) else ("Expired" if (days_left is not None and days_left < 0) else "Hari ini")

            client_ctx = (
                f"[Ingatan Identitas Klien Terdaftar]: Nomor WhatsApp ini (+{clean_phone}) sebelumnya sudah terdaftar dan tersimpan di database sebagai "
                f"'{c_name}' (ID: {cid}, PIC: {existing_client.get('pic', '-')}, Produk: {existing_client.get('product')}, No Seri: {existing_client.get('serial')}, "
                f"Status Customer Care: {'Aktif (' + days_str + ')' if cc_active else 'Tidak Aktif / Expired'}). "
                f"Kamu MASIH MENGINGAT klien ini dari percakapan sebelumnya. Langsung sapa dan sebut nama perusahaannya ({c_name}) tanpa perlu menanyakan ulang nama PT/CV-nya!]\n"
            )

    # Hindari duplikasi prefix
    current_subagent = _get_client_subagent(clean_phone)
    target_subagent, route_reason = _route_message_to_subagent(clean_phone, raw_text, current_subagent)
    _set_client_subagent(clean_phone, target_subagent, route_reason)
    subagent_directive = _build_subagent_directive(target_subagent, active_client if 'active_client' in locals() and active_client else (matched_client if 'matched_client' in locals() and matched_client else existing_client if 'existing_client' in locals() and existing_client else None), now_text)

    if not raw_text.startswith("[Waktu Server:"):
        return {
            "action": "rewrite",
            "text": f"{time_prefix}{client_ctx}{subagent_directive}\n[Pesan Pengirim]:\n{raw_text}"
        }
    return None

def register(ctx: Any) -> None:
    ctx.register_tool(
        name="cek_waktu_dan_tanggal_hari_ini",
        toolset="zahir_cs",
        schema=CEK_WAKTU_SCHEMA,
        handler=cek_waktu_handler,
        emoji="⏰"
    )
    ctx.register_tool(
        name="cari_data_klien_zahir",
        toolset="zahir_cs",
        schema=CARI_KLIEN_SCHEMA,
        handler=cari_data_klien_handler,
        emoji="🔍"
    )
    ctx.register_tool(
        name="input_kredensial_ultraviewer",
        toolset="zahir_cs",
        schema=INPUT_ULTRAVIEWER_SCHEMA,
        handler=input_ultraviewer_handler,
        emoji="💻"
    )
    ctx.register_tool(
        name="tautkan_nomor_telepon_klien",
        toolset="zahir_cs",
        schema=TAUTKAN_NOMOR_SCHEMA,
        handler=tautkan_nomor_handler,
        emoji="📱"
    )
    ctx.register_tool(
        name="hapus_nomor_telepon_klien",
        toolset="zahir_cs",
        schema=HAPUS_NOMOR_SCHEMA,
        handler=hapus_nomor_handler,
        emoji="🗑️"
    )
    ctx.register_tool(
        name="cari_panduan_dan_solusi_zahir",
        toolset="zahir_cs",
        schema=CARI_PANDUAN_SCHEMA,
        handler=cari_panduan_handler,
        emoji="📚"
    )
    ctx.register_tool(
        name="cari_brosur_dan_katalog_zahir",
        toolset="zahir_cs",
        schema=CARI_BROSUR_SCHEMA,
        handler=cari_brosur_handler,
        emoji="📑"
    )
    # Daftarkan hook pre-dispatch agar setiap pesan masuk disisipi tanggal server real-time, ingatan profil klien, dan directive sub-agent
    ctx.register_hook("pre_gateway_dispatch", pre_gateway_dispatch_hook)
