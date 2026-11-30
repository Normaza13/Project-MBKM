from typing import Any, Dict

HELP_TEXT = """🏢 *Layanan Bantuan & Customer Care PT Zahir Internasional*
────────────
Halo! Selamat datang di layanan resmi informasi & bantuan teknis Zahir.

Kami siap membantu Anda terkait:
1. *Konsultasi Produk & Modul:* Informasi fitur Zahir 6, Zahir 7, dan Zahir Online (Cloud).
2. *Pengecekan Status Lisensi:* Pengecekan masa aktif lisensi & status Customer Care.
3. *Bantuan Remote Aktivasi Ulang:* Bantuan teknisi remote via UltraViewer untuk pemegang Customer Care aktif.
4. *Penawaran Renewal:* Informasi estimasi biaya perpanjangan lisensi tahunan & pemesanan invoice.

Silakan sampaikan pertanyaan atau kendala yang Anda alami. Tim kami akan dengan senang hati membantu Anda. Terima kasih."""

OWNER_IDS = {"6281100000001", "0811-0000-0001", "10000000000001"}

def handle(event_type: str, context: Dict[str, Any]) -> Dict[str, Any]:
    cmd = str(context.get("command", "")).strip().lower()
    raw_uid = str(context.get("user_id", "")).strip()
    digits_uid = "".join(filter(str.isdigit, raw_uid))

    is_owner = digits_uid in OWNER_IDS or digits_uid.endswith("81100000001")
    if not is_owner:
        try:
            from gateway.whatsapp_identity import expand_whatsapp_aliases
            aliases = expand_whatsapp_aliases(raw_uid)
            if aliases and ("6281100000001" in aliases or "10000000000001" in aliases):
                is_owner = True
        except Exception:
            pass

    # Jika pemilik menjalankan /new atau /reset atau /clear:
    # Sesi sudah di-reset oleh pre_gateway_dispatch_hook, balas langsung dengan sapaan ramah tanpa banner notifikasi sistem
    if is_owner and cmd in {"new", "reset", "clear", "/new", "/reset", "/clear"}:
        return {
            "decision": "handled",
            "message": "Halo, ada yang bisa kami bantu?"
        }

    if cmd in {"help", "start", "/help", "/start"}:
        return {
            "decision": "handled",
            "message": HELP_TEXT
        }

    # Terse refusal untuk perintah internal sistem lain bagi user umum
    return {
        "decision": "handled",
        "message": "Maaf, perintah tidak dikenali. Ada yang bisa kami bantu seputar produk atau lisensi Zahir Anda?"
    }
