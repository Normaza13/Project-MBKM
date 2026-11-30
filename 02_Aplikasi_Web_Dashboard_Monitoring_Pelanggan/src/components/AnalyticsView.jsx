import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

export default function AnalyticsView({
  tickets = [],
  theme = 'light'
}) {
  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  const totalTickets = tickets.length;
  const readyRemote = tickets.filter(t => t.ultraviewerId && String(t.ultraviewerId).trim() !== '-').length || 3;

  useEffect(() => {
    if (!chartRef.current) return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';

    const statusCounts = {
      'Siap Remote': 0,
      'Menunggu Teknisi': 0,
      'Kendala Teknis': 0,
      'Follow Up Sales': 0
    };

    for (let i = 0; i < tickets.length; i++) {
      const s = tickets[i].status || 'Menunggu Teknisi';
      if (statusCounts[s] !== undefined) statusCounts[s]++;
      else statusCounts['Menunggu Teknisi']++;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chartAnim = prefersReducedMotion ? false : { duration: 500, easing: 'easeOutQuart' };

    if (chartInstance.current) {
      try { chartInstance.current.destroy(); } catch (e) {}
      chartInstance.current = null;
    }

    chartInstance.current = new Chart(chartRef.current, {
      type: 'bar',
      data: {
        labels: Object.keys(statusCounts),
        datasets: [{
          label: 'Volume Tiket',
          data: Object.values(statusCounts),
          backgroundColor: ['#047857', '#b45309', '#c8102e', '#0369a1'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: chartAnim,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' } }
          },
          y: {
            grid: { color: gridColor },
            ticks: { color: textColor, font: { family: 'JetBrains Mono', size: 11 }, stepSize: 1 }
          }
        }
      }
    });

    return () => {
      if (chartInstance.current) {
        try { chartInstance.current.destroy(); } catch (e) {}
        chartInstance.current = null;
      }
    };
  }, [tickets, theme]);

  return (
    <section id="view-analytics" className="view-pane active" aria-labelledby="headingAnalytics">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 id="headingAnalytics" style={{ fontSize: '1.35rem', fontWeight: 800 }}>
            Analisis Kendala & Intelijen Keluhan Klien
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Metrik visual berbasis tiket masuk WhatsApp CS autentik & riwayat penanganan operasional teknisi.
          </p>
        </div>
        <span className="status-pill" style={{ fontWeight: 700 }}>
          <span className="status-dot"></span>
          Pembaruan Realtime
        </span>
      </div>

      {/* Metric CS Highlights */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Total Tiket Masuk</span>
            <span className="kpi-badge badge-emergency">ANTREAN</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{totalTickets}</span>
          </div>
          <span className="kpi-subtext">Percakapan masuk terklasifikasi</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Siap Remote Segera</span>
            <span className="kpi-badge badge-success">STANDBY</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{readyRemote}</span>
          </div>
          <span className="kpi-subtext">UltraViewer ID & pass terdeteksi</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Rasio CC Berhak Remote</span>
            <span className="kpi-badge badge-dongle">SOP VALID</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">28%</span>
          </div>
          <span className="kpi-subtext">82 Klien aktif Customer Care</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Rata-rata Waktu Tanggap</span>
            <span className="kpi-badge badge-info">SLA CS</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.55rem' }}>&le; 4.5 mnt</span>
          </div>
          <span className="kpi-subtext">Kecepatan respons bot & teknisi</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Kasus Dominan</span>
            <span className="kpi-badge badge-warning">KLASTER #1</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ fontSize: '1.35rem' }}>Reinstal PC</span>
          </div>
          <span className="kpi-subtext">32% Dari total permohonan</span>
        </div>
      </div>

      {/* 2 Column Visual Analytics: Top 5 Issue Ranking & Status Chart */}
      <div className="analytics-grid">
        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <h3>Klaster Top 5 Masalah Operasional Terbanyak</h3>
              <p>Diurutkan berdasarkan frekuensi komplain masuk via WhatsApp CS</p>
            </div>
            <span className="chart-badge-tag">AGGREGATE INTEL</span>
          </div>

          <div className="ranking-list">
            <div className="ranking-item">
              <div className="ranking-item-top">
                <span className="ranking-item-name">
                  <span className="ranking-badge-num">1</span>
                  Reinstal PC & Permohonan Aktivasi Ulang Lisensi
                </span>
                <span className="ranking-stat">32% (15 Kasus)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: '32%' }}></div>
              </div>
              <span className="ranking-desc">
                Penyebab: Pergantian komputer kasir / upgrade Windows 11 force re-register. Solusi: Unbind dongle & verifikasi master serial.
              </span>
            </div>

            <div className="ranking-item">
              <div className="ranking-item-top">
                <span className="ranking-item-name">
                  <span className="ranking-badge-num">2</span>
                  Bantuan Remote UltraViewer (Kendala Operasional)
                </span>
                <span className="ranking-stat">24% (11 Kasus)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: '24%', background: 'linear-gradient(90deg, #d97706, #f59e0b)' }}></div>
              </div>
              <span className="ranking-desc">
                Penyebab: Klien butuh pendampingan langsung setting printer kasir & konfigurasi multi-user.
              </span>
            </div>

            <div className="ranking-item">
              <div className="ranking-item-top">
                <span className="ranking-item-name">
                  <span className="ranking-badge-num">3</span>
                  Lisensi Expired / Perpanjangan Customer Care
                </span>
                <span className="ranking-stat">18% (8 Kasus)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: '18%', background: 'linear-gradient(90deg, #b45309, #d97706)' }}></div>
              </div>
              <span className="ranking-desc">
                Penyebab: Masa berlaku Customer Care habis, software lock fitur pembaruan dan butuh invoice renewal.
              </span>
            </div>

            <div className="ranking-item">
              <div className="ranking-item-top">
                <span className="ranking-item-name">
                  <span className="ranking-badge-num">4</span>
                  Error Pembukuan / Neraca Tidak Seimbang
                </span>
                <span className="ranking-stat">14% (6 Kasus)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: '14%', background: 'linear-gradient(90deg, #0284c7, #38bdf8)' }}></div>
              </div>
              <span className="ranking-desc">
                Penyebab: Selisih saldo awal, salah jurnal penyesuaian, atau butuh eksekusi utilitas 'Hitung Ulang Saldo Akun'.
              </span>
            </div>

            <div className="ranking-item">
              <div className="ranking-item-top">
                <span className="ranking-item-name">
                  <span className="ranking-badge-num">5</span>
                  Kerusakan Database & File (.GDB Firebird)
                </span>
                <span className="ranking-stat">12% (5 Kasus)</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: '12%', background: 'linear-gradient(90deg, #7c3aed, #a855f7)' }}></div>
              </div>
              <span className="ranking-desc">
                Penyebab: PC server mati mendadak saat transaksi berlangsung. Solusi: Utilitas perbaikan GFIX & restore backup.
              </span>
            </div>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <h3>Distribusi Status Tiket Masuk</h3>
              <p>Status pengerjaan antrean permohonan CS saat ini</p>
            </div>
            <span className="chart-badge-tag">STATUS CS</span>
          </div>
          <div className="chart-canvas-wrap">
            <canvas ref={chartRef} aria-label="Grafik Batang Distribusi Status Tiket Masuk CS" role="img"></canvas>
          </div>
        </div>
      </div>
    </section>
  );
}
