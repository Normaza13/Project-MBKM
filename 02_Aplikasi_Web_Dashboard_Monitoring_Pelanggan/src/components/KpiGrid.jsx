import React from 'react';

export default function KpiGrid({ counts = {}, onSelectTab }) {
  return (
    <div className="kpi-grid">
      <button className="kpi-card card-total" onClick={() => onSelectTab('all')} aria-label="Tampilkan semua klien">
        <div className="kpi-header">
          <span className="kpi-title">Total Entitas Klien</span>
          <span className="kpi-badge badge-dongle">PORTFOLIO</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{counts.total || 0}</span>
        </div>
        <span className="kpi-subtext">
          {counts.totalLicenses ? `${counts.totalLicenses} total lisensi & modul` : 'Database lisensi termonitor'}
        </span>
      </button>

      <button className="kpi-card card-urgent" onClick={() => onSelectTab('urgent')} aria-label="Filter klien darurat jatuh tempo dalam 7 hari">
        <div className="kpi-header">
          <span className="kpi-title">Darurat (≤ 7 Hari)</span>
          <span className="kpi-badge badge-emergency">URGENT</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{counts.urgent || 0}</span>
        </div>
        <span className="kpi-subtext">Prioritas telepon & follow-up</span>
      </button>

      <button className="kpi-card card-warning" onClick={() => onSelectTab('warning')} aria-label="Filter klien segera habis jatuh tempo dalam 30 hari">
        <div className="kpi-header">
          <span className="kpi-title">Segera Habis (≤ 30d)</span>
          <span className="kpi-badge badge-warning">FOLLOW UP</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{counts.warning || 0}</span>
        </div>
        <span className="kpi-subtext">Kirim proforma renewal CC</span>
      </button>

      <button className="kpi-card card-expired" onClick={() => onSelectTab('expired')} aria-label="Filter klien dengan customer care expired">
        <div className="kpi-header">
          <span className="kpi-title">Customer Care Expired</span>
          <span className="kpi-badge badge-expired">NON-AKTIF</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{counts.expired || 0}</span>
        </div>
        <span className="kpi-subtext">Tidak berhak remote service</span>
      </button>

      <button className="kpi-card card-success" onClick={() => onSelectTab('safe')} aria-label="Filter klien aktif aman lebih dari 30 hari">
        <div className="kpi-header">
          <span className="kpi-title">Aktif Aman (&gt; 30d)</span>
          <span className="kpi-badge badge-success">RETENSI</span>
        </div>
        <div className="kpi-value-row">
          <span className="kpi-value">{counts.safe || 0}</span>
        </div>
        <span className="kpi-subtext">Layanan & patch terjamin</span>
      </button>
      <button className="kpi-card" onClick={() => onSelectTab('unknown')} aria-label="Filter klien dengan status CC belum terverifikasi">
        <div className="kpi-header"><span className="kpi-title">CC Belum Terverifikasi</span><span className="kpi-badge badge-info">PERIKSA DATA</span></div>
        <div className="kpi-value-row"><span className="kpi-value">{counts.unknown || 0}</span></div>
        <span className="kpi-subtext">Tanggal atau status CC belum memadai</span>
      </button>
    </div>
  );
}
