import React, { useState, useEffect, useRef, useMemo } from 'react';
import Chart from 'chart.js/auto';
import { computeDsMetrics, enrichClientWithDs, exportCleanEdaCSV, getContractFee } from '../services/dataScience.js';
import { fetchFakturSummary } from '../services/api.js';

export default function DataScienceView({
  clients = [],
  tickets = [],
  theme = 'light',
  activeQuadrantFilter,
  onSelectQuadrant,
  onShowToast
}) {
  const scatterRef = useRef(null);
  const scatterChartInstance = useRef(null);
  const [interventionPct, setInterventionPct] = useState(65);

  const metrics = computeDsMetrics(clients, tickets);

  // Revenue riil dari faktur asli (master CSV OCR)
  const fakturChartRef = useRef(null);
  const fakturChartInstance = useRef(null);
  const [fakturSummary, setFakturSummary] = useState(null);
  const [fakturError, setFakturError] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchFakturSummary()
      .then((d) => { if (alive) setFakturSummary(d); })
      .catch((e) => { if (alive) setFakturError(e); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!fakturSummary?.available || !fakturChartRef.current) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (fakturChartInstance.current) fakturChartInstance.current.destroy();
    fakturChartInstance.current = new Chart(fakturChartRef.current, {
      type: 'bar',
      data: {
        labels: fakturSummary.per_year_revenue.map((y) => y.tahun),
        datasets: [{
          label: 'Nilai Faktur (Rp)',
          data: fakturSummary.per_year_revenue.map((y) => y.revenue),
          backgroundColor: '#c8102e',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: prefersReducedMotion ? false : { duration: 400 },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => `Rp ${Number(ctx.parsed.y).toLocaleString('id-ID')}` } }
        },
        scales: {
          x: { ticks: { color: textColor, maxRotation: 60, font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: textColor, callback: (v) => `${(v / 1000000000).toFixed(1)} M` }, grid: { color: gridColor } }
        }
      }
    });
    return () => {
      if (fakturChartInstance.current) {
        fakturChartInstance.current.destroy();
        fakturChartInstance.current = null;
      }
    };
  }, [fakturSummary, theme]);

  // Real-time calculation for Churn Recovery Simulator
  const atRiskClients = useMemo(() => {
    return clients.filter((c) => {
      const ds = enrichClientWithDs(c, tickets);
      return ds.riskPct >= 50;
    });
  }, [clients, tickets]);

  const atRiskArr = useMemo(() => {
    return atRiskClients.reduce((acc, c) => acc + (getContractFee(c.fee) ?? 0), 0);
  }, [atRiskClients]);

  const followUpClientsCount = Math.floor(atRiskClients.length * interventionPct / 100);
  const [dominantSegment, dominantCount] = metrics.dominantSegment;
  const dominantPct = clients.length ? Math.round(dominantCount / clients.length * 100) : 0;

  useEffect(() => {
    if (!scatterRef.current) return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

    const ptsQ1 = [], ptsQ2 = [], ptsQ3 = [], ptsQ4 = [];

    clients.forEach((c) => {
      const ds = enrichClientWithDs(c, tickets);
      if (!ds.quadrant) return;
      const feeJt = (getContractFee(c.fee) ?? 0) / 1000000;
      const pt = { x: ds.riskPct, y: feeJt, name: c.name || 'Klien', quadrant: ds.quadrant };

      if (ds.quadrant === 'Q1') ptsQ1.push(pt);
      else if (ds.quadrant === 'Q2') ptsQ2.push(pt);
      else if (ds.quadrant === 'Q3') ptsQ3.push(pt);
      else ptsQ4.push(pt);
    });

    if (scatterChartInstance.current) {
      scatterChartInstance.current.destroy();
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chartAnim = prefersReducedMotion ? false : { duration: 500, easing: 'easeOutQuart' };

    scatterChartInstance.current = new Chart(scatterRef.current, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: '🔴 Q1: High Value & High Risk (Darurat)',
            data: ptsQ1,
            backgroundColor: '#c8102e',
            borderColor: 'transparent',
            pointRadius: 6,
            pointHoverRadius: 9
          },
          {
            label: '🟢 Q2: High Value & Low Risk (Champions)',
            data: ptsQ2,
            backgroundColor: '#047857',
            borderColor: 'transparent',
            pointRadius: 6,
            pointHoverRadius: 9
          },
          {
            label: '🟡 Q3: Low Value & High Risk (At Risk)',
            data: ptsQ3,
            backgroundColor: '#d97706',
            borderColor: 'transparent',
            pointRadius: 5,
            pointHoverRadius: 8
          },
          {
            label: '⚪ Q4: Low Value & Low Risk (Stabil)',
            data: ptsQ4,
            backgroundColor: '#64748b',
            borderColor: 'transparent',
            pointRadius: 5,
            pointHoverRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: chartAnim,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 10.5, weight: '600' },
              boxWidth: 8,
              padding: 10
            }
          },
          tooltip: {
            backgroundColor: isDark ? '#1e293b' : '#0f172a',
            titleFont: { family: 'Plus Jakarta Sans', size: 11.5, weight: '700' },
            bodyFont: { family: 'Plus Jakarta Sans', size: 11 },
            callbacks: {
              title: (items) => {
                const raw = items[0].raw;
                return raw.name;
              },
              label: (context) => {
                const pt = context.raw;
                return ` [${pt.quadrant}] Skor: ${pt.x}/100 | Kontrak: Rp ${pt.y.toFixed(1)} Juta`;
              }
            }
          }
        },
        scales: {
          x: {
            title: {
              display: true,
              text: 'Skor prioritas (0–100) →',
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }
            },
            grid: { color: gridColor },
            min: 0,
            max: 100,
            ticks: { color: textColor, font: { family: 'JetBrains Mono', size: 10 } }
          },
          y: {
            title: {
              display: true,
              text: 'Nilai kontrak (Juta Rp) ↑',
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11, weight: '700' }
            },
            grid: { color: gridColor },
            min: 0,
            ticks: { color: textColor, font: { family: 'JetBrains Mono', size: 10 } }
          }
        }
      }
    });

    return () => {
      if (scatterChartInstance.current) {
        try { scatterChartInstance.current.destroy(); } catch (e) {}
        scatterChartInstance.current = null;
      }
    };
  }, [clients, tickets, theme]);

  const handleExportEda = () => {
    const ok = exportCleanEdaCSV(clients, tickets);
    if (ok) {
      onShowToast('Dataset CSV siap analisis EDA berhasil diunduh!', 'success');
    }
  };

  return (
    <section id="view-datascience" className="view-pane active" aria-labelledby="headingDataScience">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 id="headingDataScience" style={{ fontSize: '1.35rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span>Analitik & Prioritas Layanan Pelanggan</span>
            <span className="chart-badge-tag" style={{ backgroundColor: 'var(--color-purple-bg)', color: 'var(--color-purple)', borderColor: 'var(--color-purple-border)' }}>
              BERBASIS ATURAN
            </span>
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Skor prioritas layanan 0–100 dan segmen berdasarkan sisa CC, modul, tiket aktif, serta nilai kontrak. Skor ini bukan probabilitas churn atau hasil pelatihan model.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button className="btn btn-primary btn-sm" onClick={handleExportEda} aria-label="Unduh dataset bersih siap olah untuk Pandas atau R">
            <svg style={{ width: 14, height: 14 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download Dataset Siap EDA (.CSV)
          </button>
        </div>
      </div>

      {/* 5 DS Executive Metrics */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Total Nilai Kontrak</span>
            <span className="kpi-badge badge-dongle">KONTRAK</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.45rem' }}>
              Rp {(metrics.totalArr / 1000000000).toFixed(2)} M
            </span>
          </div>
          <span className="kpi-subtext">Nilai tercatat {clients.length} klien; {metrics.missingFees} biaya belum tersedia</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Nilai Kontrak Prioritas Q1</span>
            <span className="kpi-badge badge-emergency">AT-RISK</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.45rem', color: 'var(--color-emergency)' }}>
              Rp {(metrics.atRiskRev / 1000000).toFixed(1)} Jt
            </span>
          </div>
          <span className="kpi-subtext">Kuadran Q1 (High Value - High Risk)</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Rata-rata Skor Prioritas</span>
            <span className="kpi-badge badge-warning">MEAN SCORE</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{metrics.meanChurn === null ? '—' : `${metrics.meanChurn}/100`}</span>
          </div>
          <span className="kpi-subtext">Rata-rata dari {metrics.scoredClients} klien dengan status CC terverifikasi</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Segmen Dominan</span>
            <span className="kpi-badge badge-info">ATURAN</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.25rem' }}>{dominantSegment}</span>
          </div>
          <span className="kpi-subtext">{dominantPct}% ({dominantCount} dari {clients.length} klien)</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Belum Terpetakan</span>
            <span className="kpi-badge badge-success">KELENGKAPAN</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.45rem', color: 'var(--color-success)' }}>{metrics.unclassified}</span>
          </div>
          <span className="kpi-subtext">Klien tanpa status CC atau nilai kontrak yang memadai</span>
        </div>
      </div>

      {/* Ringkasan Nilai Faktur (Master CSV OCR) */}
      <div className="master-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              Ringkasan Nilai Faktur
              <span className="chart-badge-tag" style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}>DATA NYATA</span>
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
              Agregasi nilai dari master CSV hasil ekstraksi faktur; jumlah mengikuti data yang berhasil dimuat.
            </p>
          </div>
          {fakturSummary?.available && (
            <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {fakturSummary.date_min} &rarr; {fakturSummary.date_max}
            </span>
          )}
        </div>

        {!fakturSummary && !fakturError && <div className="skeleton-bar" style={{ width: '100%', height: 160 }} />}
        {fakturSummary && !fakturSummary.available && (
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            ⚠️ Data faktur tidak tersedia: {fakturSummary.reason || 'SSD tidak terpasang'}
          </p>
        )}
        {fakturError && (
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>⚠️ Gagal memuat data faktur ({fakturError.message}).</p>
        )}
        {fakturSummary?.available && (
          <>
            <div className="kpi-grid" style={{ marginBottom: '1.25rem' }}>
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Total Nilai Faktur</span>
                  <span className="kpi-badge badge-success">FAKTUR</span>
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value" style={{ fontSize: '1.45rem', color: 'var(--color-success)' }}>
                    Rp {(fakturSummary.total_revenue / 1000000000).toFixed(2)} M
                  </span>
                </div>
                <span className="kpi-subtext">{fakturSummary.total_faktur.toLocaleString('id-ID')} faktur • {fakturSummary.total_baris.toLocaleString('id-ID')} baris produk</span>
              </div>
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Klien Ter-match</span>
                  <span className="kpi-badge badge-dongle">COVERAGE</span>
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value" style={{ fontSize: '1.45rem' }}>{fakturSummary.coverage.match_rate_pct}%</span>
                </div>
                <span className="kpi-subtext">{fakturSummary.coverage.matched} dari {fakturSummary.coverage.total_klien} klien portal terhubung ke faktur asli</span>
              </div>
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Produk Terlaris</span>
                  <span className="kpi-badge badge-info">TOP</span>
                </div>
                <div className="kpi-value-row">
                  <span className="kpi-value" style={{ fontSize: '0.98rem', fontWeight: 800 }}>
                    {fakturSummary.top_products[0]?.nama || '-'}
                  </span>
                </div>
                <span className="kpi-subtext">
                  Rp {((fakturSummary.top_products[0]?.revenue || 0) / 1000000000).toFixed(2)} M • {Math.round(fakturSummary.top_products[0]?.qty || 0).toLocaleString('id-ID')} unit
                </span>
              </div>
            </div>

            <div className="chart-canvas-wrap" style={{ height: 220 }}>
              <canvas ref={fakturChartRef} aria-label="Grafik nilai faktur per tahun" role="img"></canvas>
            </div>

            <div style={{ marginTop: '1rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              <strong>5 Produk dengan Nilai Faktur Terbesar:</strong>
              <ol style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', lineHeight: 1.7 }}>
                {fakturSummary.top_products.slice(0, 5).map((p) => (
                  <li key={p.nama}>
                    {p.nama} — Rp {Number(p.revenue).toLocaleString('id-ID')} ({Math.round(p.qty).toLocaleString('id-ID')} unit)
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
      </div>

      {/* 4-Quadrant Churn Risk Matrix */}
      <div className="master-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
              Matriks Prioritas Layanan 4-Kuadran
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Klik salah satu kuadran di bawah ini untuk langsung memfilter tabel klien sesuai prioritas intervensi tim bisnis & CS:
            </p>
          </div>
          {activeQuadrantFilter && (
            <span className="chart-badge-tag">Kuadran Aktif: {activeQuadrantFilter}</span>
          )}
        </div>

        <div className="ds-quadrant-grid">
          {/* Q1 */}
          <div
            className={`quadrant-card quadrant-q1 ${activeQuadrantFilter === 'Q1' ? 'active-quadrant' : ''}`}
            onClick={() => onSelectQuadrant('Q1')}
          >
            <div className="quadrant-header">
              <span className="quadrant-title" style={{ color: 'var(--color-emergency)' }}>
                <span style={{ fontSize: '1.1rem' }}>🔴</span> Kuadran 1: High Value &bull; High Risk
              </span>
              <span className="quadrant-count" style={{ color: 'var(--color-emergency)' }}>
                {metrics.countQ1} Klien
              </span>
            </div>
            <p className="quadrant-desc">
              <strong>Prioritas Darurat:</strong> Nilai kontrak ≥ Rp 3,5 juta dan skor prioritas ≥ 50. Tinjau status CC serta kebutuhan tindak lanjut pelanggan.
            </p>
            <div className="quadrant-action-hint">
              <span>Klik untuk tampilkan {metrics.countQ1} klien ini di tabel &rarr;</span>
            </div>
          </div>

          {/* Q2 */}
          <div
            className={`quadrant-card quadrant-q2 ${activeQuadrantFilter === 'Q2' ? 'active-quadrant' : ''}`}
            onClick={() => onSelectQuadrant('Q2')}
          >
            <div className="quadrant-header">
              <span className="quadrant-title" style={{ color: 'var(--color-success)' }}>
                <span style={{ fontSize: '1.1rem' }}>🟢</span> Kuadran 2: High Value &bull; Low Risk
              </span>
              <span className="quadrant-count" style={{ color: 'var(--color-success)' }}>
                {metrics.countQ2} Klien
              </span>
            </div>
            <p className="quadrant-desc">
              <strong>Champions & Core Retention:</strong> Nilai kontrak ≥ Rp 3,5 juta dan skor prioritas &lt; 50. Pantau kebutuhan layanan sesuai hak CC pelanggan.
            </p>
            <div className="quadrant-action-hint" style={{ color: 'var(--color-success)' }}>
              <span>Klik untuk tampilkan klien Champion di tabel &rarr;</span>
            </div>
          </div>

          {/* Q3 */}
          <div
            className={`quadrant-card quadrant-q3 ${activeQuadrantFilter === 'Q3' ? 'active-quadrant' : ''}`}
            onClick={() => onSelectQuadrant('Q3')}
          >
            <div className="quadrant-header">
              <span className="quadrant-title" style={{ color: 'var(--color-warning)' }}>
                <span style={{ fontSize: '1.1rem' }}>🟡</span> Kuadran 3: Low Value &bull; High Risk
              </span>
              <span className="quadrant-count" style={{ color: 'var(--color-warning)' }}>
                {metrics.countQ3} Klien
              </span>
            </div>
            <p className="quadrant-desc">
              <strong>Rawan Terlepas (At-Risk Accounts):</strong> Nilai kontrak &lt; Rp 3,5 juta dan skor prioritas ≥ 50. Tinjau kebutuhan layanan dan perpanjangan sesuai prosedur.
            </p>
            <div className="quadrant-action-hint" style={{ color: 'var(--color-warning)' }}>
              <span>Klik untuk tampilkan akun At-Risk di tabel &rarr;</span>
            </div>
          </div>

          {/* Q4 */}
          <div
            className={`quadrant-card quadrant-q4 ${activeQuadrantFilter === 'Q4' ? 'active-quadrant' : ''}`}
            onClick={() => onSelectQuadrant('Q4')}
          >
            <div className="quadrant-header">
              <span className="quadrant-title" style={{ color: 'var(--text-secondary)' }}>
                <span style={{ fontSize: '1.1rem' }}>⚪</span> Kuadran 4: Low Value &bull; Low Risk
              </span>
              <span className="quadrant-count">
                {metrics.countQ4} Klien
              </span>
            </div>
            <p className="quadrant-desc">
              <strong>Stabil & Potensi Upsell:</strong> Nilai kontrak &lt; Rp 3,5 juta dan skor prioritas &lt; 50. Saran modul mengikuti modul yang belum dimiliki; kesesuaiannya perlu ditinjau petugas.
            </p>
            <div className="quadrant-action-hint" style={{ color: 'var(--text-secondary)' }}>
              <span>Klik untuk tampilkan akun Stabil di tabel &rarr;</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Churn Revenue Recovery Simulator (Data Science & BI) */}
      <div className="simulator-card">
        <div className="simulator-header">
          <div className="simulator-title-group">
            <span className="simulator-badge">PERENCANAAN FOLLOW-UP</span>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0.35rem 0 0.2rem', color: 'var(--text-main)' }}>
              Rencana Jangkauan Follow-up
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              Atur porsi klien dengan skor ≥ 50 yang akan ditindaklanjuti. Perencanaan ini tidak memprediksi keberhasilan retensi atau pendapatan terselamatkan.
            </p>
          </div>

          <div className="simulator-preset-buttons">
            <button
              type="button"
              className={`btn btn-outline btn-sm ${interventionPct === 35 ? 'active-preset' : ''}`}
              onClick={() => setInterventionPct(35)}
              style={{ fontSize: '0.74rem', height: 28 }}
            >
              Konservatif (35%)
            </button>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${interventionPct === 65 ? 'active-preset' : ''}`}
              onClick={() => setInterventionPct(65)}
              style={{ fontSize: '0.74rem', height: 28 }}
            >
              Standar (65%)
            </button>
            <button
              type="button"
              className={`btn btn-outline btn-sm ${interventionPct === 90 ? 'active-preset' : ''}`}
              onClick={() => setInterventionPct(90)}
              style={{ fontSize: '0.74rem', height: 28 }}
            >
              Agresif (90%)
            </button>
          </div>
        </div>

        <div className="simulator-controls">
          <div className="slider-label-row">
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              Kapasitas Jangkauan Follow-up Tim CS:
            </span>
            <span className="slider-value-display">
              {interventionPct}% Target jangkauan
            </span>
          </div>
          <input
            type="range"
            min="10"
            max="100"
            step="5"
            value={interventionPct}
            onChange={(e) => setInterventionPct(Number(e.target.value))}
            className="simulator-slider"
            aria-label="Target persentase jangkauan intervensi follow-up klien"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            <span>10% (Minimal)</span>
            <span>50% (Kapasitas Reguler)</span>
            <span>100% (Seluruh klien prioritas)</span>
          </div>
        </div>

        <div className="simulator-results-grid">
          <div className="sim-result-box highlight">
            <span className="sim-result-label">Nilai Kontrak Klien Prioritas</span>
            <span className="sim-result-value" style={{ color: 'var(--color-success)' }}>
              Rp {(atRiskArr / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} Juta
            </span>
            <span className="sim-result-sub">
              Total nilai tercatat; bukan estimasi pendapatan yang dapat diselamatkan
            </span>
          </div>

          <div className="sim-result-box">
            <span className="sim-result-label">Target Jangkauan</span>
            <span className="sim-result-value" style={{ color: '#0369a1' }}>
              {interventionPct}%
            </span>
            <span className="sim-result-sub">
              Porsi klien prioritas yang direncanakan untuk follow-up
            </span>
          </div>

          <div className="sim-result-box">
            <span className="sim-result-label">Target Klien untuk Follow-up</span>
            <span className="sim-result-value" style={{ color: 'var(--color-purple)' }}>
              {followUpClientsCount} Klien
            </span>
            <span className="sim-result-sub">
              Dari total {atRiskClients.length} klien berisiko tinggi
            </span>
          </div>
        </div>
      </div>

      {/* 2 Column Analytics: Scatter & XAI Feature Weights */}
      <div className="analytics-grid">
        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <h3>Sebaran Skor Prioritas dan Nilai Kontrak</h3>
              <p>{clients.length - metrics.unclassified} klien terpetakan; {metrics.unclassified} belum memiliki data yang memadai</p>
            </div>
            <span className="chart-badge-tag">SCATTER MATRIX</span>
          </div>
          <div className="chart-canvas-wrap">
            <canvas ref={scatterRef} aria-label="Grafik skor prioritas layanan dan nilai kontrak" role="img"></canvas>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <h3>Dasar Skor Prioritas</h3>
              <p>Bobot aturan operasional untuk membantu petugas meninjau layanan</p>
            </div>
            <span className="chart-badge-tag">ATURAN LAYANAN</span>
          </div>
          <ul style={{ lineHeight: 1.8, paddingLeft: '1.2rem' }}>
            <li>Skor dasar: CC non-aktif/expired 84; sisa 0–7 hari 68; 8–30 hari 46; lebih dari 30 hari 12.</li>
            <li>Tambahan 10 poin jika CC non-aktif dan 8 poin jika ada tiket yang belum selesai.</li>
            <li>Jumlah modul: lebih dari 3 mengurangi 8 poin; paling banyak 1 menambah 5 poin. Skor dibatasi 6–96.</li>
            <li>Status CC yang belum terverifikasi tidak diberi skor. Nilai kontrak kosong tidak diganti angka asumsi.</li>
            <li>Skor layanan memakai sisa CC, skor modul memakai jumlah modul, dan skor nilai memakai biaya kontrak. Ini bukan RFM transaksi atau clustering.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
