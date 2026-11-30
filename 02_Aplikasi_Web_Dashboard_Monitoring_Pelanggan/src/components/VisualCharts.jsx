import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { getExpiryYM, CHART_START, CHART_END, BAR_MONTH_CODES, BAR_MONTH_LABELS, getMonthBucketLabel } from '../services/dataScience.js';

export default function VisualCharts({
  clients = [],
  theme = 'light',
  activeMonthFilter = null,
  onFilterMonth,
  onResetMonthFilter,
  activeProductFilter = '',
  onFilterProduct,
  onResetProductFilter
}) {
  const barRef = useRef(null);
  const doughnutRef = useRef(null);
  const barChartInstance = useRef(null);
  const doughnutChartInstance = useRef(null);

  // Bucket jatuh tempo dihitung saat render agar subtitle kartu & empty state selalu sinkron dengan chart
  const barBucket = useMemo(() => {
    const counts = new Array(BAR_MONTH_CODES.length).fill(0);
    let undated = 0;
    for (let i = 0; i < clients.length; i++) {
      const ym = getExpiryYM(clients[i]);
      if (!ym) { undated++; continue; }
      if (ym < CHART_START) { counts[0]++; continue; }
      if (ym >= CHART_END) { counts[counts.length - 1]++; continue; }
      const idx = BAR_MONTH_CODES.indexOf(ym);
      if (idx >= 0) counts[idx]++;
    }
    return { counts, undated };
  }, [clients]);

  const [barEmpty, setBarEmpty] = useState(false);

  useEffect(() => {
    // Catatan: barRef bisa absen (canvas diganti empty state saat tidak ada data bucket), jadi cukup jaga doughnutRef
    if (!doughnutRef.current) return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
    const cardBorderColor = isDark ? '#1a2236' : '#ffffff';

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chartAnim = prefersReducedMotion ? false : { duration: 500, easing: 'easeOutQuart' };

    // 1. Prepare Bar Data (Monthly Expiry) — parsing via getExpiryYM (fallback customerCareExpiry -> expiry)
    const monthLabels = BAR_MONTH_LABELS;
    const monthCodes = BAR_MONTH_CODES;
    const monthCounts = barBucket.counts;
    const totalBucketed = monthCounts.reduce((a, b) => a + b, 0);
    setBarEmpty(totalBucketed === 0);

    const barColors = monthLabels.map((_, i) => {
      if (i === 0 || i === 1) return '#c8102e';
      if (i === 2 || i === 3) return '#d97706';
      return '#047857';
    });

    if (barChartInstance.current) {
      try { barChartInstance.current.destroy(); } catch (e) {}
      barChartInstance.current = null;
    }

    // Hanya buat chart jika ada data bucket & canvas sedang ter-render (tidak diganti empty state)
    barChartInstance.current = totalBucketed > 0 && barRef.current ? new Chart(barRef.current, {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [{
          label: 'Jumlah Klien Jatuh Tempo',
          data: monthCounts,
          backgroundColor: barColors,
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: chartAnim,
        onClick: (evt, activeEls) => {
          if (activeEls && activeEls.length > 0) {
            const idx = activeEls[0].index;
            onFilterMonth(monthLabels[idx], monthCodes[idx]);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#1e293b' : '#0f172a',
            titleFont: { family: 'Plus Jakarta Sans', size: 12, weight: '700' },
            bodyFont: { family: 'Plus Jakarta Sans', size: 11 },
            padding: 10,
            displayColors: false,
            callbacks: {
              label: (context) => ` ${context.parsed.y} Klien (Klik untuk filter tabel)`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' } }
          },
          y: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { family: 'JetBrains Mono', size: 11 }, stepSize: 5 }
          }
        }
      }
    }) : null;

    // 2. Prepare Doughnut Data (Product Split)
    let countEnterprise = 0;
    let countStandard = 0;
    let countSmallBiz = 0;
    let countPersonal = 0;
    let countOnline = 0;

    for (let i = 0; i < clients.length; i++) {
      const p = String(clients[i].product || '').toLowerCase();
      if (p.includes('enterprise')) countEnterprise++;
      else if (p.includes('standard')) countStandard++;
      else if (p.includes('small business')) countSmallBiz++;
      else if (p.includes('personal')) countPersonal++;
      else countOnline++;
    }

    if (doughnutChartInstance.current) {
      try { doughnutChartInstance.current.destroy(); } catch (e) {}
      doughnutChartInstance.current = null;
    }

    doughnutChartInstance.current = new Chart(doughnutRef.current, {
      type: 'doughnut',
      data: {
        labels: [
          'Zahir 6 Standard',
          'Zahir 6 Enterprise',
          'Zahir 6 Small Business',
          'Zahir 6 Personal',
          'Zahir Online (Cloud)'
        ],
        datasets: [{
          data: [countStandard, countEnterprise, countSmallBiz, countPersonal, countOnline],
          backgroundColor: [
            '#c8102e',
            '#6d28d9',
            '#0369a1',
            '#b45309',
            '#047857'
          ],
          borderWidth: 2,
          borderColor: cardBorderColor
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: chartAnim,
        cutout: '72%',
        onClick: (evt, activeEls) => {
          if (activeEls && activeEls.length > 0 && onFilterProduct) {
            const idx = activeEls[0].index;
            const prods = ['Standard', 'Enterprise', 'Small Business', 'Personal', 'Online'];
            const clickedProd = prods[idx] || '';
            onFilterProduct(clickedProd);
          }
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor,
              boxWidth: 10,
              padding: 10,
              font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' }
            }
          },
          tooltip: {
            backgroundColor: isDark ? '#1e293b' : '#0f172a',
            padding: 10,
            callbacks: {
              label: (ctx) => {
                const total = clients.length || 1;
                const pct = ((ctx.parsed / total) * 100).toFixed(1);
                return ` ${ctx.label}: ${ctx.parsed} klien (${pct}%)`;
              }
            }
          }
        }
      }
    });

    return () => {
      if (barChartInstance.current) {
        try { barChartInstance.current.destroy(); } catch (e) {}
        barChartInstance.current = null;
      }
      if (doughnutChartInstance.current) {
        try { doughnutChartInstance.current.destroy(); } catch (e) {}
        doughnutChartInstance.current = null;
      }
    };
  }, [clients, theme, barBucket, barEmpty]);

  return (
    <div className="analytics-grid">
      <div className="chart-card">
        <div className="chart-card-header">
          <div className="chart-card-title">
            <h3>Jadwal Jatuh Tempo Lisensi Bulanan</h3>
            <p>
              {activeMonthFilter
                ? `Tabel di bawah difilter untuk lisensi jatuh tempo ${getMonthBucketLabel(activeMonthFilter)}.`
                : `Distribusi volume renewal per bulan — ${barBucket.counts[0]} klien sudah lewat jatuh tempo (klik batang untuk filter tabel)`}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {activeMonthFilter && (
              <>
                <span className="chart-badge-tag">Bulan: {getMonthBucketLabel(activeMonthFilter)}</span>
                <button
                  className="btn btn-outline btn-sm"
                  style={{ height: 28, fontSize: '0.75rem' }}
                  onClick={onResetMonthFilter}
                  aria-label="Batalkan filter bulan pada grafik"
                >
                  Reset Filter
                </button>
              </>
            )}
          </div>
        </div>
        <div className="chart-canvas-wrap">
          {barEmpty ? (
            <div className="chart-empty-state" role="status">
              <p>Belum ada klien dengan jatuh tempo pada rentang Agt 2026 - Apr 2027.</p>
              <p>{barBucket.undated} klien tidak memiliki tanggal jatuh tempo yang valid.</p>
            </div>
          ) : (
            <canvas ref={barRef} aria-label="Grafik Batang Jadwal Jatuh Tempo Lisensi Bulanan" role="img"></canvas>
          )}
        </div>
      </div>

      <div className="chart-card">
        <div className="chart-card-header">
          <div className="chart-card-title">
            <h3>Pangsa Edisi Produk Zahir</h3>
            <p>
              {activeProductFilter
                ? `Tabel di bawah difilter untuk edisi ${activeProductFilter}.`
                : 'Proporsi lisensi (klik porsi donat untuk memfilter data tabel)'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {activeProductFilter ? (
              <>
                <span className="chart-badge-tag" style={{ backgroundColor: 'var(--color-purple-bg)', color: 'var(--color-purple)', borderColor: 'var(--color-purple-border)' }}>
                  Produk: {activeProductFilter}
                </span>
                <button
                  className="btn btn-outline btn-sm"
                  style={{ height: 28, fontSize: '0.75rem' }}
                  onClick={onResetProductFilter}
                  aria-label="Batalkan filter produk pada grafik"
                >
                  Reset
                </button>
              </>
            ) : (
              <span className="chart-badge-tag">KLIK FILTER</span>
            )}
          </div>
        </div>
        <div className="chart-canvas-wrap">
          <canvas ref={doughnutRef} aria-label="Grafik Donat Pangsa Edisi Produk Zahir" role="img"></canvas>
        </div>
      </div>
    </div>
  );
}
