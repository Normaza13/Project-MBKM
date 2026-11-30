// Skor prioritas dan segmentasi berbasis aturan layanan.
const MONTH_ID_MAP = { jan:1, feb:2, mar:3, apr:4, mei:5, jun:6, jul:7, agu:8, agt:8, aug:8, sep:9, okt:10, oct:10, nop:11, nov:11, peb:2, des:12, dec:12 };
export function parseExpiryToYM(value) {
  if (!value) return null;
  const s = String(value).trim();
  let m = s.match(/^(\d{4})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}`;
  m = s.match(/\b(jan|feb|mar|apr|mei|jun|jul|agu|agt|aug|sep|okt|oct|nop|nov|peb|des|dec)[a-z]*\s+(\d{4})\b/i);
  if (m) { const mo = MONTH_ID_MAP[m[1].toLowerCase()]; return mo ? `${m[2]}-${String(mo).padStart(2,'0')}` : null; }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
export function getExpiryYM(client) { return parseExpiryToYM(client.customerCareExpiry) || parseExpiryToYM(client.expiry); }

// Window & bucket bar chart jatuh tempo — SATU sumber kebenaran untuk chart dan filter bulan (jangan duplikasi di komponen)
export const CHART_START = '2026-08', CHART_END = '2027-04';

const MONTH_ABBR_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];
const ymLabel = (ym, suffix = '') => `${MONTH_ABBR_ID[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}${suffix}`;
const prevMonthYm = (ym) => {
  let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1;
  if (m < 1) { m = 12; y -= 1; }
  return `${y}-${String(m).padStart(2, '0')}`;
};

// Bucket bulanan di dalam window: CHART_START s.d. bulan SEBELUM CHART_END.
// CHART_END sendiri (dan seterusnya) masuk bucket terakhir 'FAR' — inklusif, sinkron dengan clientMatchesMonthCode di bawah.
const CHART_MONTH_CODES = (() => {
  const codes = [];
  let y = Number(CHART_START.slice(0, 4)), m = Number(CHART_START.slice(5, 7));
  const endY = Number(CHART_END.slice(0, 4)), endM = Number(CHART_END.slice(5, 7));
  while (y < endY || (y === endY && m < endM)) {
    codes.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return codes;
})();

export const BAR_MONTH_CODES = ['LAPSED', ...CHART_MONTH_CODES, 'FAR'];
export const BAR_MONTH_LABELS = [
  `Sd ${ymLabel(prevMonthYm(CHART_START))}`,
  ...CHART_MONTH_CODES.map((c) => ymLabel(c)),
  `${ymLabel(CHART_END)}+`
];

// Label tampilan untuk kode bucket (fallback: kode apa adanya bila tak dikenal)
export function getMonthBucketLabel(code) {
  const idx = BAR_MONTH_CODES.indexOf(code);
  return idx >= 0 ? BAR_MONTH_LABELS[idx] : code;
}

export function clientMatchesMonthCode(client, code) {
  const ym = getExpiryYM(client);
  if (!ym) return false;
  if (code === 'LAPSED') return ym < CHART_START;
  if (code === 'FAR') return ym >= CHART_END;
  return ym === code;
}

export function getContractFee(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return null;
  const fee = Number(value);
  return Number.isFinite(fee) && fee >= 0 ? fee : null;
}

export function getClientUrgency(client, now = new Date()) {
  const unknown = { level: 'unknown', label: 'Belum terverifikasi', days: null };
  const raw = String(client.customerCareExpiry || '').trim();
  if (client.customerCare === false || /expired|non-aktif|habis/i.test(raw)) {
    return { level: 'expired', label: 'Non-aktif', days: null };
  }
  if (client.customerCare !== true) return unknown;
  // ponytail: hak aktif memerlukan tanggal eksak; tambah parser bila format sumber lain telah dikonfirmasi.
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return unknown;
  const [year, month, day] = m.slice(1).map(Number);
  const expiry = new Date(Date.UTC(year, month - 1, day));
  if (expiry.getUTCFullYear() !== year || expiry.getUTCMonth() !== month - 1 || expiry.getUTCDate() !== day) return unknown;
  const todayWib = new Date(now.getTime() + 7 * 3600000);
  const today = Date.UTC(todayWib.getUTCFullYear(), todayWib.getUTCMonth(), todayWib.getUTCDate());
  const days = Math.round((expiry.getTime() - today) / 86400000);
  if (days < 0) return { level: 'expired', label: 'Expired', days };
  if (days <= 7) return { level: 'urgent', label: days === 0 ? 'Berakhir hari ini' : `Darurat (${days}d)`, days };
  if (days <= 30) return { level: 'warning', label: `Segera (${days}d)`, days };
  return { level: 'safe', label: `Aktif (${days}d)`, days };
}

// Hitung sisa hari layanan Customer Care dari beragam format nilai di data:
//   "2027-03-10"              -> eksak (approx=false)
//   "Mei 2027"                -> dihitung s/d akhir bulan (approx=true)
//   "1 Tahun (s/d 2027)"      -> dihitung s/d akhir tahun, batas atas (approx=true, max=true)
//   "Non-Aktif / ..."         -> null (tidak ada yang dihitung)
// Return { days, approx, max } atau null.
export function getCcCountdown(client) {
  const raw = String(client?.customerCareExpiry || '').trim();
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (low.includes('non-aktif') || low.includes('expired') || low.includes('habis')) return null;

  const wib = new Date(Date.now() + 7 * 3600000);
  const today = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  const dayDiff = (target) => Math.round((target - today) / 86400000);

  let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const result = getClientUrgency({ customerCare: true, customerCareExpiry: raw });
    return result.days === null ? null : { days: result.days, approx: false, max: false };
  }

  const ym = parseExpiryToYM(raw);
  if (ym) {
    const [y, mo] = ym.split('-').map(Number);
    return { days: dayDiff(Date.UTC(y, mo, 0)), approx: true, max: false };
  }

  m = raw.match(/s\/d\s*(\d{4})/i);
  if (m) return { days: dayDiff(Date.UTC(Number(m[1]), 11, 31)), approx: true, max: true };

  return null;
}

export function enrichClientWithDs(c, tickets = []) {
  const urgency = getClientUrgency(c);
  const days = urgency.days;
  const fee = getContractFee(c.fee);
  const numMods = (c.modules || []).length;
  const hasTickets = tickets.some(t => t.status !== 'Selesai' && (t.clientId === c.id || (c.phone && t.phone === c.phone)));

  // Skor prioritas 0–100; bobot aturan, bukan probabilitas terkalibrasi.
  let baseRisk = 0.15;
  if (urgency.level === 'expired') {
    baseRisk = 0.84;
  } else if (urgency.level === 'urgent') {
    baseRisk = 0.68;
  } else if (urgency.level === 'warning') {
    baseRisk = 0.46;
  } else {
    baseRisk = 0.12;
  }

  if (!c.customerCare) baseRisk += 0.10;
  if (hasTickets) baseRisk += 0.08;
  if (numMods > 3) baseRisk -= 0.08; // High lock-in
  else if (numMods <= 1) baseRisk += 0.05;

  const finalRisk = Math.max(0.06, Math.min(0.96, baseRisk));
  const riskPct = urgency.level === 'unknown' ? null : Math.round(finalRisk * 100);

  // 2. 4-Quadrant Matrix Assignment
  let quadrant = null;
  if (fee !== null && riskPct !== null && fee >= 3500000 && riskPct >= 50) quadrant = 'Q1';
  else if (fee !== null && riskPct !== null && fee >= 3500000 && riskPct < 50) quadrant = 'Q2';
  else if (fee !== null && riskPct !== null && fee < 3500000 && riskPct >= 50) quadrant = 'Q3';
  else if (fee !== null && riskPct !== null) quadrant = 'Q4';

  // Skor layanan/modul/nilai kontrak; proxy operasional, bukan RFM transaksi.
  let rScore = 5;
  if (urgency.level === 'unknown') rScore = 0;
  else if (urgency.level === 'expired') rScore = 1;
  else if (days <= 14) rScore = 2;
  else if (days <= 45) rScore = 3;
  else if (days <= 120) rScore = 4;
  else rScore = 5;

  let fScore = Math.min(5, Math.max(1, numMods));

  let mScore = fee === null ? 0 : 1;
  if (fee >= 9000000) mScore = 5;
  else if (fee >= 5000000) mScore = 4;
  else if (fee >= 3500000) mScore = 3;
  else if (fee >= 2000000) mScore = 2;
  else mScore = fee === null ? 0 : 1;

  let segment = 'Stable Accounts';
  let segmentClass = 'rfm-hibernating';
  if (rScore === 0 || mScore === 0) {
    segment = 'Data belum lengkap';
  } else if (rScore >= 4 && mScore >= 4) {
    segment = 'Champions';
    segmentClass = 'rfm-champions';
  } else if (fScore >= 3 && mScore >= 3) {
    segment = 'Loyal Customers';
    segmentClass = 'rfm-loyal';
  } else if (rScore <= 2 && mScore >= 3) {
    segment = 'Need Attention';
    segmentClass = 'rfm-attention';
  } else if (rScore <= 2 && mScore < 3) {
    segment = 'At Risk';
    segmentClass = 'rfm-atrisk';
  } else {
    segment = 'Hibernating';
    segmentClass = 'rfm-hibernating';
  }

  // Saran modul berdasarkan modul yang belum dimiliki.
  let nextModRec = 'Multi-User 3 Seat';
  const mods = c.modules || [];
  if (!mods.includes('Multi Warehouse')) {
    nextModRec = 'Modul Multi-Warehouse';
  } else if (!mods.includes('Multi Satuan')) {
    nextModRec = 'Modul Multi-Satuan Konversi';
  } else if (!mods.includes('Produksi')) {
    nextModRec = 'Modul Perakitan & Produksi';
  }

  return {
    urgency,
    riskPct,
    quadrant,
    rScore,
    fScore,
    mScore,
    segment,
    segmentClass,
    nextModRec
  };
}

export function computeDsMetrics(clients = [], tickets = []) {
  let countQ1 = 0, countQ2 = 0, countQ3 = 0, countQ4 = 0;
  let totalArr = 0;
  let atRiskRev = 0;
  let sumRisk = 0, scoredClients = 0, missingFees = 0, unclassified = 0;
  const segments = {};

  clients.forEach(c => {
    const ds = enrichClientWithDs(c, tickets);
    const fee = getContractFee(c.fee);
    totalArr += fee ?? 0;
    if (fee === null) missingFees++;
    if (ds.riskPct !== null) { sumRisk += ds.riskPct; scoredClients++; }
    segments[ds.segment] = (segments[ds.segment] || 0) + 1;

    if (ds.quadrant === 'Q1') {
      countQ1++;
      atRiskRev += fee;
    } else if (ds.quadrant === 'Q2') {
      countQ2++;
    } else if (ds.quadrant === 'Q3') {
      countQ3++;
    } else if (ds.quadrant === 'Q4') {
      countQ4++;
    } else {
      unclassified++;
    }
  });

  return {
    totalArr,
    atRiskRev,
    meanChurn: scoredClients ? (sumRisk / scoredClients).toFixed(1) : null,
    scoredClients, missingFees, unclassified,
    dominantSegment: Object.entries(segments).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] || ['Belum ada data', 0],
    countQ1,
    countQ2,
    countQ3,
    countQ4
  };
}

function csvSafeCell(value) {
  const s = String(value ?? '');
  // Anti formula injection: Excel/LibreOffice mengeksekusi sel berawalan = + - @ sebagai formula
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

export function exportCleanEdaCSV(clients = [], tickets = []) {
  if (clients.length === 0) return false;

  const headers = [
    "client_id",
    "company_name",
    "pic_contact",
    "phone_number",
    "product_edition",
    "license_type",
    "serial_number",
    "contract_fee_idr",
    "customer_care_status",
    "days_remaining",
    "priority_score_0_100",
    "priority_quadrant",
    "service_remaining_score",
    "module_count_score",
    "contract_value_score",
    "rule_based_segment",
    "modules_installed_count"
  ];

  const rows = clients.map(c => {
    const urgency = getClientUrgency(c);
    const ds = enrichClientWithDs(c, tickets);
    const cleanPhone = (c.phone || '-').replace(/[^0-9]/g, '');

    return [
      c.id,
      `"${csvSafeCell((c.name || '').replace(/"/g, '""'))}"`,
      `"${csvSafeCell((c.pic || '-').replace(/"/g, '""'))}"`,
      `"${csvSafeCell(cleanPhone || '-')}"`,
      `"${csvSafeCell(c.product || '')}"`,
      `"${csvSafeCell(c.type || '')}"`,
      `"${csvSafeCell(c.serial || '')}"`,
      getContractFee(c.fee) ?? '',
      c.customerCare ? 1 : 0,
      urgency.days,
      ds.riskPct,
      `"${ds.quadrant}"`,
      ds.rScore,
      ds.fScore,
      ds.mScore,
      `"${ds.segment}"`,
      (c.modules || []).length
    ];
  });

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `Zahir_Dataset_Siap_EDA_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

export function exportDataCSV(filteredClients = []) {
  if (filteredClients.length === 0) return false;
  const headers = ["ID", "Nama Perusahaan", "PIC", "Nomor Telepon", "Produk", "Tipe Kunci", "Nomor Seri", "ID Dongle", "Jatuh Tempo CC", "Biaya Kontrak"];
  const rows = filteredClients.map(c => [
    c.id,
    `"${csvSafeCell((c.name || '').replace(/"/g, '""'))}"`,
    `"${csvSafeCell((c.pic || '').replace(/"/g, '""'))}"`,
    `"${csvSafeCell(c.phone || '-')}"`,
    `"${csvSafeCell(c.product || '')}"`,
    `"${csvSafeCell(c.type || '')}"`,
    `"${csvSafeCell(c.serial || '')}"`,
    `"${csvSafeCell(c.dongle || c.dongleId || '')}"`,
    `"${csvSafeCell(c.customerCareExpiry || '')}"`,
    getContractFee(c.fee) ?? ''
  ]);

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `Zahir_Clients_Export_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
