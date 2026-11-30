"""Smoke test Zahir Portal (port 8080) — jalankan: python3 test_tracker.py
Password admin diambil dari env ZAHIR_TEST_PASS dulu; fallback ke file
.credentials_bootstrap.txt untuk kompatibilitas fleet.
Test tiket ditandai AUDITTEST (bersihkan manual via UI atau /api/clients/reset).
WA selalu dry-run untuk nomor non-whitelist.
"""
import json
import os
import urllib.request
import urllib.error

BASE = "http://localhost:8080"
CRED_FILE = "/home/server/website_prototipe_zahir/.credentials_bootstrap.txt"

PASS, FAIL = 0, 0

def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  PASS  {name}")
    else:
        FAIL += 1
        print(f"  FAIL  {name} {detail}")

def req(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=10) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()

# 1. Halaman publik
st, body = req("GET", "/")
html = body.decode()
check("GET / -> 200", st == 200)
check("Bundle JS direferensikan", "assets/index-" in html and ".js" in html)
check("Manifest PWA", "/manifest.webmanifest" in html)

# 2. File sensitif tidak bocor dari web root
for f in ("clients.json", "users.json", "tickets.json", "server.py", ".credentials_bootstrap.txt"):
    st, _ = req("GET", f"/{f}")
    check(f"Web root tidak menyajikan {f} (404)", st == 404, f"-> {st}")

# 3. Auth: tanpa token harus 401
st, _ = req("GET", "/api/clients")
check("GET /api/clients tanpa token -> 401", st == 401)
st, _ = req("PUT", "/api/clients/1", {"name": "x"})
check("PUT tanpa token -> 401", st == 401)
st, _ = req("POST", "/api/clients/reset", {})
check("POST reset tanpa token -> 401", st == 401)

# 4. Login
st, _ = req("POST", "/api/auth/login", {"username": "admin", "password": "password-salah-banget"})
check("Password salah -> 401", st == 401, f"-> {st}")

def _load_admin_pw():
    env = os.environ.get("ZAHIR_TEST_PASS")
    if env:
        return env
    with open(CRED_FILE) as f:
        return dict(line.strip().split("=", 1) for line in f if "=" in line and not line.startswith("#"))["admin"]

pw = _load_admin_pw()

st, body = req("POST", "/api/auth/login", {"username": "admin", "password": pw})
check("Login admin -> 200", st == 200, f"-> {st}")
token = json.loads(body).get("token") if st == 200 else ""
check("Token diterima", bool(token))

# 5. Endpoint terlindungi bekerja dengan token
st, body = req("GET", "/api/clients", token=token)
clients = json.loads(body) if st == 200 else []
check("GET /api/clients -> 200 list", st == 200 and isinstance(clients, list) and len(clients) > 0,
      f"-> {st}, {len(clients) if isinstance(clients, list) else '?'} klien")

st, body = req("GET", "/api/tickets", token=token)
tickets = json.loads(body) if st == 200 else []
check("GET /api/tickets -> 200 list", st == 200 and isinstance(tickets, list), f"-> {st}")

st, body = req("GET", "/api/status", token=token)
status = json.loads(body) if st == 200 else {}
check("GET /api/status authenticated", st == 200 and status.get("authenticated") is True)

# 6. Simulasi tiket (marker AUDITTEST) -> verifikasi klasifikasi & uv_pass tersimpan
SIM_MSG = ("Audit smoke test komputer habis diinstal ulang. Tolong remotin ya mas. "
           "ID UltraViewer: 999 888 777 pass: audittest99")
st, body = req("POST", "/api/tickets", {
    "clientId": -777001, "clientName": "AUDITTEST Smoke Client", "phone": "6281100000001",
    "rawMessage": SIM_MSG, "subAgent": "CS Technical Support"
}, token=token)
ticket = json.loads(body) if st in (200, 201) else {}
check("POST /api/tickets -> 200/201", st in (200, 201), f"-> {st}")
check("Tiket terklasifikasi Reinstal", "Reinstal" in str(ticket.get("category", "")),
      f"-> {ticket.get('category')}")
check("ultraviewerId tersimpan", ticket.get("ultraviewerId") == "999 888 777",
      f"-> {ticket.get('ultraviewerId')}")
check("ultraviewerPass tersimpan (fix audit)", ticket.get("ultraviewerPass") == "audittest99",
      f"-> {ticket.get('ultraviewerPass')}")

# 7. WA ke nomor asing harus dry-run
st, body = req("POST", "/api/whatsapp/send", {"phone": "6281100000001", "message": "audit", "dry_run": False}, token=token)
wa = json.loads(body) if st == 200 else {}
check("WA nomor asing otomatis dry-run", st == 200 and wa.get("dry_run") is True)

# 7b. Security headers (CSP & Referrer-Policy) di semua response
try:
    with urllib.request.urlopen(BASE + "/", timeout=10) as resp:
        csp_page = resp.headers.get("Content-Security-Policy", "")
except (urllib.error.HTTPError, urllib.error.URLError):
    csp_page = ""
check("CSP header hadir di halaman", "default-src 'self'" in csp_page, "-> tidak ada CSP")
r = urllib.request.Request(BASE + "/api/status")
try:
    with urllib.request.urlopen(r, timeout=10) as resp:
        csp = resp.headers.get("Content-Security-Policy", "")
        rp = resp.headers.get("Referrer-Policy", "")
except urllib.error.HTTPError:
    csp, rp = "", ""
check("CSP pada endpoint API", "default-src 'self'" in csp, f"-> {csp[:40]}")
check("Referrer-Policy no-referrer", rp == "no-referrer", f"-> {rp}")

# 7c. Endpoint faktur (data nyata master CSV)
st, _ = req("GET", "/api/faktur/summary")
check("GET /api/faktur/summary tanpa token -> 401", st == 401)

st, body = req("GET", "/api/faktur/summary", token=token)
fsum = json.loads(body) if st == 200 else {}
check("GET /api/faktur/summary -> 200 available", st == 200 and fsum.get("available") is True, f"-> {st}")
check("Faktur: 6.672 faktur unik (cross-checked dengan CSV mentah)",
      fsum.get("total_faktur") == 6672, f"-> {fsum.get('total_faktur')}")
check("Faktur: revenue ter-rekoniliasi (Rp 30.690.272.218)",
      fsum.get("total_revenue") == 30690272218, f"-> {fsum.get('total_revenue')}")
check("Faktur: rentang 2003-2026", fsum.get("date_min", "")[:4] == "2003" and fsum.get("date_max", "")[:4] == "2026",
      f"-> {fsum.get('date_min')} .. {fsum.get('date_max')}")
cov = fsum.get("coverage", {})
check("Faktur: coverage match (normalisasi suffix + tanpa containment)",
      cov.get("total_klien") == 293 and isinstance(cov.get("matched"), int) and cov.get("matched", 0) > 250, f"-> {cov}")

st, body = req("GET", "/api/faktur/client/99999999", token=token)
check("GET /api/faktur/client/<id tak ada> -> 404", st == 404, f"-> {st}")

# Cari satu klien yang ter-match lalu verifikasi endpoint per-klien
st, body = req("GET", "/api/clients", token=token)
all_clients = json.loads(body) if st == 200 else []
tested_client = None
for c in all_clients:
    st, body = req("GET", f"/api/faktur/client/{c['id']}", token=token)
    if st == 200:
        cdata = json.loads(body)
        if cdata.get("total_faktur", 0) > 0:
            tested_client = cdata
            break
check("GET /api/faktur/client/<id> ter-match",
      tested_client is not None and tested_client.get("match_method") in ("hp", "nama")
      and tested_client.get("total_revenue", 0) > 0,
      f"-> {tested_client.get('match_method') if tested_client else 'tidak ada klien match'}")

# 8. Sanity: tidak ada tiket AUDITTEST lama tersisa sebelum run ini
stale = [t for t in tickets if "AUDITTEST" in json.dumps(t)]
check("Tidak ada tiket AUDITTEST lama", len(stale) == 0,
      f"-> {len(stale)} tiket lama (bersihkan via UI atau reset)")

# 9. Fitur ganti password: validasi, eksekusi, revoke sesi, rollback
cred_pw = pw

st, body = req("POST", "/api/auth/change-password", {"old_password": "bukan-password", "new_password": "AuditTemp12345"}, token=token)
check("Ganti password: password lama salah -> 400", st == 400, f"-> {st}")

st, body = req("POST", "/api/auth/change-password", {"old_password": cred_pw, "new_password": "pendek"}, token=token)
check("Ganti password: password terlalu lemah -> 400", st == 400, f"-> {st}")

TEMP_PW = "AuditTemp12345"
st, body = req("POST", "/api/auth/change-password", {"old_password": cred_pw, "new_password": TEMP_PW}, token=token)
check("Ganti password: sukses -> 200", st == 200, f"-> {st} {body[:80] if st != 200 else ''}")

st, _ = req("GET", "/api/auth/me", token=token)
check("Sesi lama di-revoke setelah ganti password -> 401", st == 401, f"-> {st}")

st, body = req("POST", "/api/auth/login", {"username": "admin", "password": TEMP_PW})
check("Login dengan password baru -> 200", st == 200, f"-> {st}")
token2 = json.loads(body).get("token") if st == 200 else ""

st, body = req("POST", "/api/auth/change-password", {"old_password": TEMP_PW, "new_password": cred_pw}, token=token2)
check("Rollback ke password asli -> 200", st == 200, f"-> {st}")

st, body = req("POST", "/api/auth/login", {"username": "admin", "password": cred_pw})
check("Login dengan password asli setelah rollback -> 200", st == 200, f"-> {st}")
if st == 200:
    req("POST", "/api/auth/logout", token=json.loads(body).get("token"))

# 10. Self-cleanup: hapus tiket AUDITTEST langsung dari tickets.json (atomic, pola sama dengan server)
import os
import tempfile
TICKETS_FILE = "/home/server/website_prototipe_zahir/tickets.json"
with open(TICKETS_FILE, encoding="utf-8") as f:
    live = json.load(f)
kept = [t for t in live if "AUDITTEST" not in json.dumps(t)]
fd, tmp = tempfile.mkstemp(dir=os.path.dirname(TICKETS_FILE))
with os.fdopen(fd, "w", encoding="utf-8") as f:
    json.dump(kept, f, ensure_ascii=False, indent=2)
os.replace(tmp, TICKETS_FILE)
check("Self-cleanup tiket AUDITTEST", len(kept) == len(live) - 1, f"-> {len(live)} -> {len(kept)}")

print(f"\nHasil: {PASS} PASS, {FAIL} FAIL")
exit(1 if FAIL else 0)
