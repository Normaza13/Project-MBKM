import React, { useState, useMemo } from 'react';
import { enrichClientWithDs, getClientUrgency, getMonthBucketLabel, getCcCountdown } from '../services/dataScience.js';

export default function MasterTable({
  clients = [],
  tickets = [],
  isLoading = false,
  activeTab = 'all',
  onSelectTab,
  productFilter,
  onProductFilterChange,
  keyFilter,
  onKeyFilterChange,
  pipelineFilter,
  onPipelineFilterChange,
  pipelineOptions = [],
  industryFilter,
  onIndustryFilterChange,
  industryOptions = [],
  currentPage,
  onPageChange,
  pageSize = 15,
  onOpenClientDrawer,
  onQuickLaunchRemote,
  onOpenFollowUpModal,
  density = 'comfortable',
  onToggleDensity,
  activeMonthFilter,
  onResetMonthFilter,
  activeQuadrantFilter,
  onResetQuadrantFilter,
  searchQuery,
  onClearSearch,
  onResetAllFilters
}) {
  const [sortField, setSortField] = useState('urgency');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc'
  const [highlightedIndex, setHighlightedIndex] = useState(null);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => {
      let comp = 0;
      if (sortField === 'name') {
        comp = String(a.name || '').localeCompare(String(b.name || ''));
      } else if (sortField === 'fee') {
        comp = (Number(a.fee) || 0) - (Number(b.fee) || 0);
      } else if (sortField === 'urgency') {
        const ua = getClientUrgency(a).days;
        const ub = getClientUrgency(b).days;
        comp = ua - ub;
      } else if (sortField === 'product') {
        comp = String(a.product || '').localeCompare(String(b.product || ''));
      }
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [clients, sortField, sortOrder]);

  const totalItems = sortedClients.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);
  const pageItems = sortedClients.slice(startIdx, endIdx);

  // Pagination smart window
  let startPage = Math.max(1, currentPage - 2);
  let endPage = Math.min(totalPages, startPage + 4);
  if (endPage - startPage < 4) {
    startPage = Math.max(1, endPage - 4);
  }
  const pageNumbers = [];
  for (let p = startPage; p <= endPage; p++) {
    pageNumbers.push(p);
  }

  const renderSortIndicator = (field) => {
    if (sortField !== field) return <span style={{ opacity: 0.35, marginLeft: 4 }}>↕</span>;
    return <span style={{ color: 'var(--zahir-red)', marginLeft: 4, fontWeight: 800 }}>{sortOrder === 'asc' ? '↑' : '↓'}</span>;
  };

  // Smart Keyboard navigation across rows
  React.useEffect(() => {
    const handleTableKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (pageItems.length === 0) return;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev === null || prev >= pageItems.length - 1 ? 0 : prev + 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev === null || prev <= 0 ? pageItems.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && highlightedIndex !== null && pageItems[highlightedIndex]) {
        e.preventDefault();
        onOpenClientDrawer(pageItems[highlightedIndex].id);
      } else if ((e.key === 'r' || e.key === 'R') && highlightedIndex !== null && pageItems[highlightedIndex]) {
        e.preventDefault();
        onQuickLaunchRemote(pageItems[highlightedIndex]);
      }
    };
    window.addEventListener('keydown', handleTableKey);
    return () => window.removeEventListener('keydown', handleTableKey);
  }, [pageItems, highlightedIndex, onOpenClientDrawer, onQuickLaunchRemote]);

  const hasActiveFilters = (activeTab !== 'all') || Boolean(activeMonthFilter) || Boolean(activeQuadrantFilter) || Boolean(productFilter) || Boolean(keyFilter) || Boolean(pipelineFilter) || Boolean(industryFilter) || Boolean(searchQuery);

  return (
    <div className="master-card">
      <div className="master-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Kategori Status Filter Klien">
          <button
            className={`filter-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => onSelectTab('all')}
            role="tab"
            aria-selected={activeTab === 'all'}
          >
            Semua Klien <span className="filter-count">{totalItems}</span>
          </button>
          <button
            className={`filter-tab ${activeTab === 'urgent' ? 'active' : ''}`}
            onClick={() => onSelectTab('urgent')}
            role="tab"
            aria-selected={activeTab === 'urgent'}
          >
            Darurat &le; 7 Hari
          </button>
          <button
            className={`filter-tab ${activeTab === 'warning' ? 'active' : ''}`}
            onClick={() => onSelectTab('warning')}
            role="tab"
            aria-selected={activeTab === 'warning'}
          >
            Segera Habis &le; 30d
          </button>
          <button
            className={`filter-tab ${activeTab === 'expired' ? 'active' : ''}`}
            onClick={() => onSelectTab('expired')}
            role="tab"
            aria-selected={activeTab === 'expired'}
          >
            Expired
          </button>
          <button
            className={`filter-tab ${activeTab === 'safe' ? 'active' : ''}`}
            onClick={() => onSelectTab('safe')}
            role="tab"
            aria-selected={activeTab === 'safe'}
          >
            Aktif Aman
          </button>
        </div>

        <div className="toolbar-subfilters">
          <label htmlFor="filterProductSelect" className="sr-only">Filter Edisi Produk</label>
          <select
            className="select-input"
            id="filterProductSelect"
            value={productFilter}
            onChange={(e) => onProductFilterChange(e.target.value)}
            aria-label="Filter berdasarkan edisi produk Zahir"
          >
            <option value="">Semua Edisi Produk</option>
            <option value="Enterprise">Zahir Enterprise</option>
            <option value="Standard">Zahir Standard</option>
            <option value="Small Business">Zahir Small Business</option>
            <option value="Personal">Zahir Personal</option>
            <option value="Online">Zahir Online (Cloud)</option>
          </select>

          <label htmlFor="filterKeyTypeSelect" className="sr-only">Filter Tipe Kunci</label>
          <select
            className="select-input"
            id="filterKeyTypeSelect"
            value={keyFilter}
            onChange={(e) => onKeyFilterChange(e.target.value)}
            aria-label="Filter berdasarkan tipe proteksi kunci lisensi"
          >
            <option value="">Semua Tipe Kunci</option>
            <option value="USB Dongle">USB Dongle (HASP)</option>
            <option value="Cloud Softkey">Cloud Softkey</option>
          </select>

          <label htmlFor="filterPipelineSelect" className="sr-only">Filter Pipeline Sales</label>
          <select
            className="select-input"
            id="filterPipelineSelect"
            value={pipelineFilter}
            onChange={(e) => onPipelineFilterChange(e.target.value)}
            aria-label="Filter berdasarkan pipeline penjualan"
          >
            <option value="">Semua Pipeline</option>
            {pipelineOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <label htmlFor="filterIndustrySelect" className="sr-only">Filter Industri</label>
          <select
            className="select-input"
            id="filterIndustrySelect"
            value={industryFilter}
            onChange={(e) => onIndustryFilterChange(e.target.value)}
            aria-label="Filter berdasarkan industri klien"
          >
            <option value="">Semua Industri</option>
            {industryOptions.map((ind) => (
              <option key={ind} value={ind}>{ind}</option>
            ))}
          </select>

          {onToggleDensity && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onToggleDensity}
              title={density === 'compact' ? 'Ganti ke Mode Lapang (Comfortable)' : 'Ganti ke Mode Rapat (Compact)'}
              style={{ height: 38, padding: '0 0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
            >
              {density === 'compact' ? '⊞ Rapat' : '▤ Lapang'}
            </button>
          )}
        </div>
      </div>

      {hasActiveFilters && (
        <div className="active-filters-bar">
          <span style={{ fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <svg style={{ width: 14, height: 14, color: 'var(--zahir-red)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            Filter Aktif:
          </span>

          {activeTab !== 'all' && (
            <span className="active-filter-chip">
              Status: <strong>{activeTab.toUpperCase()}</strong>
              <button onClick={() => onSelectTab('all')} aria-label="Hapus filter status">✕</button>
            </span>
          )}

          {activeMonthFilter && (
            <span className="active-filter-chip">
              Bulan: <strong>{getMonthBucketLabel(activeMonthFilter)}</strong>
              <button onClick={onResetMonthFilter} aria-label="Hapus filter bulan">✕</button>
            </span>
          )}

          {activeQuadrantFilter && (
            <span className="active-filter-chip" style={{ color: 'var(--color-purple)' }}>
              Kuadran: <strong>{activeQuadrantFilter}</strong>
              <button onClick={onResetQuadrantFilter} aria-label="Hapus filter kuadran">✕</button>
            </span>
          )}

          {productFilter && (
            <span className="active-filter-chip">
              Produk: <strong>{productFilter}</strong>
              <button onClick={() => onProductFilterChange('')} aria-label="Hapus filter produk">✕</button>
            </span>
          )}

          {keyFilter && (
            <span className="active-filter-chip">
              Kunci: <strong>{keyFilter}</strong>
              <button onClick={() => onKeyFilterChange('')} aria-label="Hapus filter tipe kunci">✕</button>
            </span>
          )}

          {pipelineFilter && (
            <span className="active-filter-chip">
              Pipeline: <strong>{pipelineFilter}</strong>
              <button onClick={() => onPipelineFilterChange('')} aria-label="Hapus filter pipeline">✕</button>
            </span>
          )}

          {industryFilter && (
            <span className="active-filter-chip">
              Industri: <strong>{industryFilter}</strong>
              <button onClick={() => onIndustryFilterChange('')} aria-label="Hapus filter industri">✕</button>
            </span>
          )}

          {searchQuery && (
            <span className="active-filter-chip">
              Cari: <em>"{searchQuery}"</em>
              <button onClick={() => onClearSearch && onClearSearch()} aria-label="Hapus kata kunci pencarian">✕</button>
            </span>
          )}

          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ height: 24, padding: '0 0.55rem', fontSize: '0.72rem', borderColor: 'var(--color-emergency)', color: 'var(--color-emergency)', marginLeft: 'auto' }}
            onClick={onResetAllFilters}
          >
            Reset Semua Filter
          </button>
        </div>
      )}

      <div className="table-responsive desktop-table-view">
        <table className={`data-table ${density === 'compact' ? 'compact' : ''}`} aria-label="Tabel Data Pemantauan Lisensi Klien Zahir">
          <thead>
            <tr>
              <th
                scope="col"
                className="col-company"
                onClick={() => handleSort('name')}
                style={{ cursor: 'pointer', userSelect: 'none' }}
                title="Klik untuk mengurutkan nama perusahaan"
              >
                Perusahaan & PIC {renderSortIndicator('name')}
              </th>
              <th
                scope="col"
                className="col-product"
                onClick={() => handleSort('product')}
                style={{ cursor: 'pointer', userSelect: 'none' }}
                title="Klik untuk mengurutkan produk"
              >
                Produk & Edisi {renderSortIndicator('product')}
              </th>
              <th scope="col" className="col-serial">Serial & Dongle ID</th>
              <th
                scope="col"
                className="col-cc"
                onClick={() => handleSort('urgency')}
                style={{ cursor: 'pointer', userSelect: 'none' }}
                title="Klik untuk mengurutkan jatuh tempo (paling mendesak)"
              >
                Customer Care & Sisa {renderSortIndicator('urgency')}
              </th>
              <th scope="col" className="col-remote">Hak Remote Service</th>
              <th scope="col" className="col-action">Aksi Cepat</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={`skel-${i}`}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={`skel-${i}-${j}`} className={j === 2 ? 'col-serial' : ''} style={{ padding: '0.9rem 0.75rem' }}>
                      <div className="skeleton-bar" style={{ width: j === 0 ? '70%' : '45%' }} />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageItems.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
                  <svg style={{ width: 36, height: 36, margin: '0 auto 0.75rem', opacity: 0.5 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p style={{ fontWeight: 700, fontSize: '0.95rem' }}>Tidak ada klien yang cocok dengan kriteria filter</p>
                  <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Coba atur ulang kata kunci pencarian atau ubah filter status.</p>
                  {onResetAllFilters && (
                    <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: '0.9rem' }} onClick={onResetAllFilters}>
                      Reset Semua Filter
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              pageItems.map((c, idx) => {
                const ds = enrichClientWithDs(c, tickets);
                const isDongle = String(c.type || '').includes('Dongle');
                const isRemoteEligible = ['safe', 'warning', 'urgent'].includes(ds.urgency.level);
                const ccCd = getCcCountdown(c);

                let badgeClass = ds.urgency.level === 'unknown' ? 'badge-info' : 'badge-success';
                if (ds.urgency.level === 'urgent') badgeClass = 'badge-emergency';
                else if (ds.urgency.level === 'warning') badgeClass = 'badge-warning';
                else if (ds.urgency.level === 'expired') badgeClass = 'badge-expired';

                return (
                  <tr
                    key={c.id}
                    className={highlightedIndex === idx ? 'table-row-focused' : ''}
                    style={{ cursor: 'pointer' }}
                    onClick={(e) => {
                      if (e.target.closest('button')) return;
                      setHighlightedIndex(idx);
                      onOpenClientDrawer(c.id);
                    }}
                  >
                    <td className="col-company">
                      <div className="company-name">{c.name || 'Nama Tidak Tersedia'}</div>
                      <div className="company-sub">
                        <span>PIC: <strong>{c.pic || '-'}</strong></span>
                        <span>&bull;</span>
                        <span className="mono-code" style={{ fontSize: '0.72rem' }}>
                          {c.phone && c.phone !== '-' ? c.phone : 'Tanpa No. HP'}
                        </span>
                      </div>
                    </td>

                    <td className="col-product">
                      <div className="product-pill">{c.product || 'Zahir Accounting'}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                        <span className={`product-edition-badge ${isDongle ? 'badge-dongle' : 'badge-cloud'}`} style={{ marginTop: 0 }}>
                          {isDongle ? 'USB Dongle' : 'Cloud'}
                        </span>
                        <span className={`badge-rfm ${ds.segmentClass}`}>
                          {ds.segment}
                        </span>
                        {c.csv_items && c.csv_items.length > 1 && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: 'var(--color-purple)',
                              backgroundColor: 'var(--color-purple-bg)',
                              border: '1px solid var(--color-purple-border)',
                              padding: '0.1rem 0.35rem',
                              borderRadius: 'var(--radius-sm)',
                              cursor: 'pointer'
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenClientDrawer(c.id);
                            }}
                            title={c.csv_items.map(it => `${it.produk} (${it.qty})`).join(', ')}
                          >
                            +{c.csv_items.length - 1} Item Lisensi
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="col-serial">
                      <div className="mono-code" title="Nomor Seri Lisensi">{c.serial || '-'}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        ID: <span className="mono-code" style={{ padding: '0.1rem 0.35rem', fontSize: '0.7rem' }}>{c.dongle || c.dongleId || '-'}</span>
                      </div>
                    </td>

                    <td className="col-cc">
                      <div className="cc-expiry-date">{c.customerCareExpiry || 'Tanggal belum tersedia'}</div>
                      <div>
                        <span className={`cc-status-pill ${badgeClass}`}>
                          {ds.urgency.label}
                        </span>
                      </div>
                      {ccCd && (
                        <div className={`cc-countdown cc-cd-${ccCd.days < 0 ? 'overdue' : ccCd.days <= 7 ? 'critical' : ccCd.days <= 30 ? 'warning' : 'safe'}`}>
                          {ccCd.days < 0
                            ? `Lewat ${Math.abs(ccCd.days)} hari`
                            : `${ccCd.max ? 'Sisa maks. ' : ccCd.approx ? '± Sisa ' : 'Sisa '}${ccCd.days} hari`}
                        </div>
                      )}
                    </td>

                    <td className="col-remote">
                      <span className={`remote-eligibility ${isRemoteEligible ? 'badge-success' : 'badge-expired'}`}>
                        {isRemoteEligible ? 'CC Aktif' : ds.urgency.level === 'unknown' ? 'Periksa CC' : 'Tidak Berhak'}
                      </span>
                    </td>

                    <td className="col-action">
                      <div className="action-group">
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => onOpenFollowUpModal(c)}
                          title="Buka generator template follow-up WhatsApp resmi"
                          aria-label={`Buka template WA untuk ${c.name}`}
                          style={{ color: '#047857', borderColor: 'rgba(4, 120, 87, 0.3)', padding: '0 0.55rem' }}
                        >
                          <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                          </svg>
                          WA
                        </button>

                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => onOpenClientDrawer(c.id)}
                          aria-label={`Lihat rincian lengkap untuk ${c.name}`}
                        >
                          Detail
                        </button>

                        {isRemoteEligible ? (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => onQuickLaunchRemote(c)}
                            title="1-Klik Launch UltraViewer & Kirim Notif Terhubung"
                            aria-label={`1-Klik panggil remote untuk ${c.name}`}
                          >
                            <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            Remote
                          </button>
                        ) : (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ opacity: 0.5, cursor: 'not-allowed' }}
                            title={ds.urgency.label}
                            aria-label={`Remote terkunci: ${ds.urgency.label}`}
                            disabled
                          >
                            Terkunci
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card-Based List View (Touch & Android Friendly) */}
      <div className="mobile-cards-view">
        {pageItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-muted)' }}>
            <p style={{ fontWeight: 700 }}>Tidak ada klien yang cocok dengan filter</p>
            {onResetAllFilters && !isLoading && (
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: '0.75rem' }} onClick={onResetAllFilters}>
                Reset Semua Filter
              </button>
            )}
          </div>
        ) : (
          pageItems.map((c, idx) => {
            const ds = enrichClientWithDs(c, tickets);
            const isDongle = String(c.type || '').includes('Dongle');
            const isRemoteEligible = ['safe', 'warning', 'urgent'].includes(ds.urgency.level);
            const ccCd = getCcCountdown(c);

            let badgeClass = ds.urgency.level === 'unknown' ? 'badge-info' : 'badge-success';
            if (ds.urgency.level === 'urgent') badgeClass = 'badge-emergency';
            else if (ds.urgency.level === 'warning') badgeClass = 'badge-warning';
            else if (ds.urgency.level === 'expired') badgeClass = 'badge-expired';

            return (
              <div
                key={c.id}
                className={`mobile-client-card ${highlightedIndex === idx ? 'table-row-focused' : ''}`}
                onClick={() => {
                  setHighlightedIndex(idx);
                  onOpenClientDrawer(c.id);
                }}
              >
                <div className="mobile-card-top">
                  <div>
                    <h4 className="mobile-card-company">{c.name || 'Nama Tidak Tersedia'}</h4>
                    <div className="mobile-card-meta">
                      <span>PIC: <strong>{c.pic || '-'}</strong></span>
                      <span>&bull;</span>
                      <span className="mono-code" style={{ fontSize: '0.72rem' }}>{c.phone && c.phone !== '-' ? c.phone : 'Tanpa No. HP'}</span>
                    </div>
                  </div>
                  <span className={`cc-status-pill ${badgeClass}`} style={{ flexShrink: 0, fontSize: '0.68rem', padding: '0.2rem 0.5rem' }}>
                    {ds.urgency.label}
                  </span>
                </div>

                <div className="mobile-card-body">
                  <div className="product-pill" style={{ display: 'inline-block' }}>{c.product || 'Zahir Accounting'}</div>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.3rem', alignItems: 'center' }}>
                    <span className={`product-edition-badge ${isDongle ? 'badge-dongle' : 'badge-cloud'}`} style={{ marginTop: 0 }}>
                      {isDongle ? 'USB Dongle' : 'Cloud'}
                    </span>
                    <span className={`badge-rfm ${ds.segmentClass}`}>
                      {ds.segment}
                    </span>
                    {c.csv_items && c.csv_items.length > 1 && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: 'var(--color-purple)',
                          backgroundColor: 'var(--color-purple-bg)',
                          border: '1px solid var(--color-purple-border)',
                          padding: '0.1rem 0.35rem',
                          borderRadius: 'var(--radius-sm)'
                        }}
                      >
                        +{c.csv_items.length - 1} Lisensi
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                    Serial: <span className="mono-code">{c.serial || '-'}</span> &bull; CC: <strong>{c.customerCareExpiry || 'Tanggal belum tersedia'}</strong>
                    {ccCd && (
                      <span className={`cc-countdown cc-cd-${ccCd.days < 0 ? 'overdue' : ccCd.days <= 7 ? 'critical' : ccCd.days <= 30 ? 'warning' : 'safe'}`} style={{ marginLeft: '0.3rem' }}>
                        {ccCd.days < 0
                          ? `Lewat ${Math.abs(ccCd.days)} hr`
                          : `${ccCd.max ? 'sisa maks. ' : 'sisa '}${ccCd.days} hr`}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mobile-card-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onOpenFollowUpModal(c)}
                    style={{ color: '#047857', borderColor: 'rgba(4, 120, 87, 0.3)', flex: 1, justifyContent: 'center' }}
                  >
                    <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                    WhatsApp
                  </button>

                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onOpenClientDrawer(c.id)}
                    style={{ flex: 1, justifyContent: 'center' }}
                  >
                    Detail
                  </button>

                  {isRemoteEligible ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onQuickLaunchRemote(c)}
                      style={{ flex: 1.2, justifyContent: 'center' }}
                    >
                      <svg style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      Remote
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ opacity: 0.5, cursor: 'not-allowed', flex: 1.2, justifyContent: 'center' }}
                      disabled
                    >
                      Terkunci
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="pagination-bar">
        <div className="pagination-info" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <span>Menampilkan {totalItems === 0 ? 0 : startIdx + 1}-{endIdx} dari {totalItems} klien ({sortField === 'urgency' ? 'Urgensi' : sortField})</span>
          <span className="hide-on-mobile" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            ⌨ <em>Navigasi:</em> <kbd style={{ padding: '0.1rem 0.35rem', background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-base)', borderRadius: 3, fontFamily: 'var(--font-mono)' }}>J</kbd>/<kbd style={{ padding: '0.1rem 0.35rem', background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-base)', borderRadius: 3, fontFamily: 'var(--font-mono)' }}>K</kbd> baris &bull; <kbd style={{ padding: '0.1rem 0.35rem', background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-base)', borderRadius: 3, fontFamily: 'var(--font-mono)' }}>Enter</kbd> detail &bull; <kbd style={{ padding: '0.1rem 0.35rem', background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-base)', borderRadius: 3, fontFamily: 'var(--font-mono)' }}>R</kbd> remote
          </span>
        </div>
        <div className="pagination-controls" aria-label="Navigasi Halaman Data">
          <button
            className="page-btn"
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            aria-label="Halaman data sebelumnya"
          >
            &larr;
          </button>
          {pageNumbers.map((p) => (
            <button
              key={p}
              className={`page-btn ${p === currentPage ? 'active' : ''}`}
              onClick={() => onPageChange(p)}
              aria-label={`Buka halaman ${p}`}
            >
              {p}
            </button>
          ))}
          <button
            className="page-btn"
            disabled={currentPage === totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            aria-label="Halaman data berikutnya"
          >
            &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}
