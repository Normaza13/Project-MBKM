import React, { useState, useEffect, useMemo, useRef } from 'react';
import Header from './components/Header.jsx';
import Sidebar from './components/Sidebar.jsx';
import MobileBottomNav from './components/MobileBottomNav.jsx';
import KpiGrid from './components/KpiGrid.jsx';
import TriageBanner from './components/TriageBanner.jsx';
import VisualCharts from './components/VisualCharts.jsx';
import MasterTable from './components/MasterTable.jsx';
import ClientDrawer from './components/ClientDrawer.jsx';
import DataScienceView from './components/DataScienceView.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import TicketsView from './components/TicketsView.jsx';
import SopView from './components/SopView.jsx';
import ClientModal from './components/ClientModal.jsx';
import ChangePasswordModal from './components/ChangePasswordModal.jsx';
import ConfirmModal from './components/ConfirmModal.jsx';
import ImportCsvModal from './components/ImportCsvModal.jsx';
import WhatsAppFollowUpModal from './components/WhatsAppFollowUpModal.jsx';
import LoginView from './components/LoginView.jsx';
import Toast from './components/Toast.jsx';

import {
  getStoredToken,
  getStoredUser,
  clearStoredSession,
  loginUser,
  logoutUser,
  fetchClients,
  fetchTickets,
  launchRemote,
  resetDatabase,
  resetSingleClient,
  clearClientPhone,
  addNewClient,
  simulateIncomingTicket,
  sendTestWhatsApp,
  sendWhatsAppMessage,
  updateClient,
  updateTicket,
  changePassword,
  importClients
} from './services/api.js';

import {
  getClientUrgency,
  enrichClientWithDs,
  clientMatchesMonthCode,
  exportDataCSV
} from './services/dataScience.js';

import './styles/design-tokens.css';

export default function App() {
  const [clients, setClients] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [activeView, setActiveView] = useState('dashboard');
  const [activeTab, setActiveTab] = useState('all');
  const [productFilter, setProductFilter] = useState('');
  const [keyFilter, setKeyFilter] = useState('');
  const [pipelineFilter, setPipelineFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [activeMonthFilter, setActiveMonthFilter] = useState(null);
  const [activeQuadrantFilter, setActiveQuadrantFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [followUpClient, setFollowUpClient] = useState(null);
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [isChangePwModalOpen, setIsChangePwModalOpen] = useState(false);
  const [isImportCsvOpen, setIsImportCsvOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [isInitialLoad, setIsInitialLoad] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [notifMuted, setNotifMuted] = useState(() => localStorage.getItem('zahir_notif_mute') === '1');
  const [flashCount, setFlashCount] = useState(0);
  const prevTicketIdsRef = useRef(null);

  const toggleNotifMute = () => {
    setNotifMuted((prev) => {
      const next = !prev;
      localStorage.setItem('zahir_notif_mute', next ? '1' : '0');
      if (next) setFlashCount(0);
      return next;
    });
  };

  // Deteksi tiket baru antar polling -> chime + judul tab berkedip
  useEffect(() => {
    const currentIds = new Set(tickets.map((t) => t.id));
    if (prevTicketIdsRef.current === null) {
      prevTicketIdsRef.current = currentIds;
      return;
    }
    const newOnes = [...currentIds].filter((id) => !prevTicketIdsRef.current.has(id));
    prevTicketIdsRef.current = currentIds;
    if (newOnes.length > 0 && document.hidden) {
      setFlashCount((prev) => prev + newOnes.length);
      if (!notifMuted) {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            if (ctx.state === 'suspended') ctx.resume();
            const playTone = (freq, startAt, dur) => {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.value = freq;
              gain.gain.setValueAtTime(0.0001, startAt);
              gain.gain.exponentialRampToValueAtTime(0.25, startAt + 0.02);
              gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start(startAt);
              osc.stop(startAt + dur);
            };
            const now = ctx.currentTime;
            playTone(659.25, now, 0.15);      // E5
            playTone(880.0, now + 0.15, 0.25); // A5
          }
        } catch (audioErr) {
          console.warn('Chime gagal:', audioErr);
        }
      }
    }
  }, [tickets, notifMuted]);

  // Judul tab berkedip saat ada tiket baru & tab tidak aktif
  const BASE_TITLE = 'Zahir Portal — Monitoring Lisensi & CS Intelligence';
  useEffect(() => {
    if (flashCount <= 0) {
      if (document.title !== BASE_TITLE) document.title = BASE_TITLE;
      return;
    }
    let shown = false;
    const timer = setInterval(() => {
      shown = !shown;
      document.title = shown ? `(${flashCount}) 🔔 Tiket Baru!` : BASE_TITLE;
    }, 1000);
    const clearOnFocus = () => {
      if (!document.hidden) setFlashCount(0);
    };
    document.addEventListener('visibilitychange', clearOnFocus);
    window.addEventListener('focus', clearOnFocus);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', clearOnFocus);
      window.removeEventListener('focus', clearOnFocus);
      document.title = BASE_TITLE;
    };
  }, [flashCount]);

  // Confirmation dialog (pengganti native confirm(), Promise-based)
  const askConfirm = (title, message, opts = {}) => new Promise((resolve) => {
    setConfirmState({
      title,
      message,
      danger: opts.danger !== false,
      confirmLabel: opts.confirmLabel || 'Ya, Lanjutkan',
      resolve
    });
  });

  const handleConfirmOk = () => {
    if (confirmState?.resolve) confirmState.resolve(true);
    setConfirmState(null);
  };

  const handleConfirmCancel = () => {
    if (confirmState?.resolve) confirmState.resolve(false);
    setConfirmState(null);
  };
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem('zahir_theme') || 'light');
  const [authToken, setAuthToken] = useState(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [density, setDensity] = useState(() => localStorage.getItem('zahir_density') || 'comfortable');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Sync theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('zahir_theme', theme);
  }, [theme]);

  // Toggle table density mode
  const toggleDensity = () => {
    const next = density === 'comfortable' ? 'compact' : 'comfortable';
    setDensity(next);
    localStorage.setItem('zahir_density', next);
    showToast(`Mode tabel diubah ke: ${next === 'compact' ? 'Rapat (Compact)' : 'Lapang (Comfortable)'}`);
  };

  // Load initial data (Protected)
  const loadData = async () => {
    const token = getStoredToken();
    if (!token) {
      setClients([]);
      setTickets([]);
      return;
    }

    try {
      const [cData, tData] = await Promise.all([
        fetchClients(),
        fetchTickets()
      ]);
      setClients(Array.isArray(cData) ? cData : []);
      setTickets(Array.isArray(tData) ? tData : []);
      setHasLoadedOnce(true);
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') {
        clearStoredSession();
        setAuthToken('');
        setCurrentUser(null);
        setClients([]);
        setTickets([]);
        showToast('Sesi autentikasi telah berakhir. Silakan login kembali.');
      } else {
        console.error('Error loading data:', err);
        showToast('Gagal terhubung ke API backend');
      }
    }
  };

  useEffect(() => {
    if (authToken) {
      loadData();
    } else {
      setClients([]);
      setTickets([]);
    }
  }, [authToken]);

  const handleLoginSuccess = async (username, password) => {
    const data = await loginUser(username, password);
    setAuthToken(data.token);
    setCurrentUser(data.user);
    showToast(`Selamat datang, ${data.user.name}!`);
  };

  const handleLogout = async () => {
    const ok = await askConfirm('Keluar Akun', 'Yakin ingin keluar dari sistem Zahir Portal?', { confirmLabel: 'Ya, Keluar' });
    if (!ok) return;
    await logoutUser();
    setAuthToken('');
    setCurrentUser(null);
    setClients([]);
    setTickets([]);
    showToast('Sesi ditutup. Anda telah keluar dari sistem.');
  };

  // Instant Manual Sync from Server
  const handleManualSync = async () => {
    setIsSyncing(true);
    await loadData();
    setIsSyncing(false);
    showToast('Data berhasil disinkronkan langsung dari server!');
  };

  // Background Auto-sync every 30 seconds
  useEffect(() => {
    if (!authToken) return;
    const timer = setInterval(() => {
      loadData();
    }, 30000);
    return () => clearInterval(timer);
  }, [authToken]);

  // Global Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        const input = document.getElementById('globalSearchInput');
        if (input) input.focus();
      }
      if (e.key === 'Escape') {
        setIsDrawerOpen(false);
        setIsAddModalOpen(false);
        setEditingClient(null);
        setIsFollowUpModalOpen(false);
        setIsChangePwModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Toast helper
  const showToast = (message) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Toggle Theme
  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    showToast(`Mode tampilan diubah ke ${theme === 'light' ? 'Gelap' : 'Terang'}`);
  };

  // KPI calculations
  const kpiCounts = useMemo(() => {
    let urgent = 0;
    let warning = 0;
    let expired = 0;
    let safe = 0;

    let totalLicenses = 0;
    clients.forEach((c) => {
      totalLicenses += (c.csv_items?.length || 1);
      const u = getClientUrgency(c);
      if (u.level === 'urgent') urgent++;
      else if (u.level === 'warning') warning++;
      else if (u.level === 'expired') expired++;
      else if (u.level === 'safe') safe++;
    });

    return {
      total: clients.length,
      totalLicenses,
      urgent,
      warning,
      expired,
      safe,
      unknown: clients.length - urgent - warning - expired - safe,
      tickets: tickets.length
    };
  }, [clients, tickets]);

  // Opsi dropdown pipeline & industri (unique + sorted)
  const pipelineOptions = useMemo(
    () => [...new Set(clients.map((c) => String(c.pipeline || '').trim()).filter(Boolean))].sort(),
    [clients]
  );
  const industryOptions = useMemo(
    () => [...new Set(clients.map((c) => String(c.industry || '').trim()).filter(Boolean))].sort(),
    [clients]
  );

  // Filtered clients
  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const urgency = getClientUrgency(c);

      // Status Tab filter
      if (activeTab === 'urgent' && urgency.level !== 'urgent') return false;
      if (activeTab === 'warning' && urgency.level !== 'warning') return false;
      if (activeTab === 'expired' && urgency.level !== 'expired') return false;
      if (activeTab === 'unknown' && urgency.level !== 'unknown') return false;
      if (activeTab === 'safe' && urgency.level !== 'safe') return false;

      // Month chart filter (kode 'LAPSED'/'FAR' = di luar rentang Agt 2026 - Apr 2027)
      if (activeMonthFilter && !clientMatchesMonthCode(c, activeMonthFilter)) return false;

      // Quadrant filter (DS)
      if (activeQuadrantFilter) {
        const ds = enrichClientWithDs(c, tickets);
        if (ds.quadrant !== activeQuadrantFilter) return false;
      }

      // Product filter
      if (productFilter && !String(c.product || '').toLowerCase().includes(productFilter.toLowerCase())) {
        return false;
      }

      // Key filter
      if (keyFilter && !String(c.type || '').toLowerCase().includes(keyFilter.toLowerCase())) {
        return false;
      }

      // Pipeline filter (exact match)
      if (pipelineFilter && String(c.pipeline || '').trim() !== pipelineFilter) {
        return false;
      }

      // Industry filter (exact match)
      if (industryFilter && String(c.industry || '').trim() !== industryFilter) {
        return false;
      }

      // Search query
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchName = String(c.name || '').toLowerCase().includes(q);
        const matchPic = String(c.pic || '').toLowerCase().includes(q);
        const matchSerial = String(c.serial || '').toLowerCase().includes(q);
        const matchDongle = String(c.dongle || c.dongleId || '').toLowerCase().includes(q);
        const matchPhone = String(c.phone || '').includes(q);
        if (!matchName && !matchPic && !matchSerial && !matchDongle && !matchPhone) {
          return false;
        }
      }

      return true;
    });
  }, [clients, tickets, activeTab, activeMonthFilter, activeQuadrantFilter, productFilter, keyFilter, pipelineFilter, industryFilter, searchQuery]);

  // Selected client for Drawer
  const selectedClient = useMemo(() => {
    return clients.find((c) => c.id === selectedClientId) || null;
  }, [clients, selectedClientId]);

  // Handlers
  const handleOpenClientDrawer = (id) => {
    setSelectedClientId(id);
    setIsDrawerOpen(true);
  };

  const handleCloseClientDrawer = () => {
    setIsDrawerOpen(false);
  };

  const handleFilterMonth = (label, code) => {
    setActiveMonthFilter(code);
    setCurrentPage(1);
    showToast(`Menampilkan klien jatuh tempo: ${label}`);
  };

  const handleResetMonthFilter = () => {
    setActiveMonthFilter(null);
    setCurrentPage(1);
    showToast('Filter grafik bulan dibatalkan');
  };

  const handleFilterProduct = (prod) => {
    setProductFilter(prod);
    setCurrentPage(1);
    showToast(`Tabel difilter untuk produk: ${prod}`);
  };

  const handleResetProductFilter = () => {
    setProductFilter('');
    setCurrentPage(1);
    showToast('Filter produk dibatalkan');
  };

  const handleResetAllFilters = () => {
    setActiveTab('all');
    setActiveMonthFilter(null);
    setActiveQuadrantFilter(null);
    setProductFilter('');
    setKeyFilter('');
    setPipelineFilter('');
    setIndustryFilter('');
    setSearchQuery('');
    setCurrentPage(1);
    showToast('Semua filter berhasil di-reset');
  };

  const handleSelectQuadrant = (quadrant) => {
    setActiveQuadrantFilter(quadrant);
    setActiveView('dashboard');
    setActiveTab('all');
    setCurrentPage(1);
    showToast(`Tabel difilter untuk Kuadran ${quadrant}`);
  };

  // Launch Remote & Trigger Automatic WhatsApp Notification
  const handleLaunchRemoteWithNotify = async ({
    clientName,
    pic,
    phone,
    ultraviewerId,
    ultraviewerPass,
    notifyClient = true
  }) => {
    try {
      showToast(`Menghubungkan UltraViewer untuk ${clientName}...`);
      const res = await launchRemote(clientName, ultraviewerId, ultraviewerPass);

      let msgSent = false;
      const cleanPhone = (phone || '').replace(/[^0-9]/g, '');

      if (notifyClient && cleanPhone && cleanPhone !== '-') {
        const picGreeting = pic && pic !== '-' ? pic : 'Bapak/Ibu';
        const connectMsg = `Halo ${picGreeting} (${clientName}),\n\nTim Customer Care Zahir saat ini telah *terhubung ke komputer Anda* melalui UltraViewer.\n\nMohon untuk tidak menggerakkan mouse atau keyboard selama proses troubleshooting berlangsung agar teknisi kami dapat menangani kendala dengan cepat dan lancar.\n\nTerima kasih atas kerja samanya.`;
        try {
          await sendWhatsAppMessage(phone, connectMsg);
          msgSent = true;
        } catch (waErr) {
          console.error('Error sending WhatsApp connection notice:', waErr);
        }
      }

      if (res.success) {
        showToast(
          msgSent
            ? `UltraViewer diluncurkan & notifikasi otomatis terhubung terkirim ke klien (${phone})!`
            : 'UltraViewer diluncurkan, ID disalin ke clipboard!'
        );
      } else {
        showToast(res.error || 'Gagal memanggil UltraViewer');
      }
    } catch (e) {
      showToast('Koneksi ke backend remote gagal');
    }
  };

  // Save Service Note in Drawer & Trigger WhatsApp Resolution Notice
  const handleSaveServiceNote = async ({
    clientId,
    clientName,
    pic,
    phone,
    status,
    note,
    notifyWa = true
  }) => {
    try {
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const newHistoryItem = {
        date: dateStr,
        tech: 'Indra (Teknisi Zahir)',
        status: status === 'Selesai' ? 'Sukses Teratasi' : status,
        note: note
      };

      await updateClient(clientId, {
        new_history: newHistoryItem,
        remoteStatus: status === 'Selesai' ? 'Selesai Diaktivasi' : 'Kendala Teknis'
      });

      let waDelivered = false;
      const cleanPhone = (phone || '').replace(/[^0-9]/g, '');

      if (notifyWa && cleanPhone && cleanPhone !== '-') {
        const picGreeting = pic && pic !== '-' ? pic : 'Bapak/Ibu';
        const resolutionMsg = `Halo ${picGreeting} (${clientName}),\n\nSesi remote support via UltraViewer telah *selesai dilaksanakan* oleh teknisi kami.\n\n• Status: *${status === 'Selesai' ? 'Selesai (Kendala Teratasi)' : status}*\n• Catatan Penanganan: ${note}\n\nSilakan dicek kembali operasional software Zahir Anda. Jika ada pertanyaan atau kendala lanjutan, tim kami siap membantu kembali.\n\nTerima kasih atas kepercayaan Anda menggunakan Zahir Accounting.`;
        try {
          await sendWhatsAppMessage(phone, resolutionMsg);
          waDelivered = true;
        } catch (waErr) {
          console.error('Error sending resolution WhatsApp notice:', waErr);
        }
      }

      await loadData();
      showToast(
        waDelivered
          ? `Catatan tersimpan & laporan selesai otomatis terkirim ke WhatsApp klien (${phone})!`
          : 'Catatan servis teknisi berhasil disimpan ke riwayat klien!'
      );
    } catch (e) {
      showToast('Gagal menyimpan catatan servis');
    }
  };

  // Resolve Ticket in TicketsView & Trigger WhatsApp Resolution Notice
  const handleResolveTicket = async ({
    ticketId,
    clientId,
    clientName,
    phone,
    status,
    note,
    notifyWa = true
  }) => {
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB`;

      await updateTicket(ticketId, {
        status: status,
        resolution: `[Teknisi CS]: ${note}`,
        closedAt: timeStr
      });

      if (clientId) {
        const newHist = {
          date: now.toISOString().slice(0, 10),
          tech: 'Teknisi CS',
          status: status,
          note: `[Tiket ${ticketId}] ${note}`
        };
        await updateClient(clientId, { new_history: newHist });
      }

      let waDelivered = false;
      const cleanPhone = (phone || '').replace(/[^0-9]/g, '');

      if (notifyWa && cleanPhone && cleanPhone !== '-') {
        const ticketMsg = `Halo ${clientName},\n\nTiket bantuan operasional Zahir Anda (*ID: ${ticketId}*) telah kami perbarui:\n\n• Status: *${status}*\n• Catatan: ${note}\n\nTerima kasih telah menghubungi Customer Care Zahir Surabaya.`;
        try {
          await sendWhatsAppMessage(phone, ticketMsg);
          waDelivered = true;
        } catch (waErr) {
          console.error('Error sending ticket resolution WhatsApp notice:', waErr);
        }
      }

      await loadData();
      showToast(
        waDelivered
          ? `Tiket ${ticketId} diselesaikan & notifikasi terkirim ke WhatsApp klien!`
          : `Tiket ${ticketId} berhasil diperbarui!`
      );
    } catch (e) {
      showToast('Gagal menyelesaikan tiket');
    }
  };

  const handleQuickRemoteLatest = () => {
    if (tickets.length > 0) {
      const t = tickets[0];
      handleLaunchRemoteWithNotify({
        clientName: t.clientName || 'Klien WA',
        pic: t.pic || t.clientName,
        phone: t.phone,
        ultraviewerId: t.ultraviewerId,
        ultraviewerPass: t.ultraviewerPass,
        notifyClient: true
      });
    } else {
      showToast('Tidak ada antrean tiket aktif saat ini');
    }
  };

  const handleOpenFollowUpModal = (clientData) => {
    setFollowUpClient(clientData);
    setIsFollowUpModalOpen(true);
  };

  const handleChangePassword = async (oldPw, newPw) => {
    try {
      await changePassword(oldPw, newPw);
      showToast('Password berhasil diganti. Silakan login kembali.');
      await logoutUser();
      setAuthToken('');
      setCurrentUser(null);
      setClients([]);
      setTickets([]);
    } catch (e) {
      showToast(e.message || 'Gagal mengganti password');
      throw e;
    }
  };

  const handleImportClients = async (rows, skipped) => {
    try {
      showToast(`Mengimpor ${rows.length} klien...`);
      const res = await importClients(rows);
      showToast(res.message || `Import selesai: ${rows.length} klien ditambahkan.`);
      if (skipped > 0) showToast(`(${skipped} baris dilewati karena tanpa nama)`);
      await loadData();
    } catch (e) {
      showToast(e.message || 'Gagal import klien');
      throw e;
    }
  };

  const handleSendViaBotModal = async (phone, text) => {
    try {
      showToast(`Mengirim pesan WhatsApp ke ${phone}...`);
      const res = await sendWhatsAppMessage(phone, text);
      if (res.success) {
        showToast(`Pesan berhasil dikirim via Bot WhatsApp ke ${phone}!`);
      } else {
        showToast(res.error || 'Gagal mengirim pesan via Bot');
      }
    } catch (e) {
      showToast('Gagal menghubungi bridge WhatsApp');
    }
  };

  const handleExportCsv = () => {
    const ok = exportDataCSV(filteredClients);
    if (ok) showToast('File CSV berhasil diunduh');
    else showToast('Tidak ada data untuk diekspor');
  };

  const handleResetOriginal = async () => {
    const ok = await askConfirm('Reset Data Awal', 'Peringatan: Kembalikan SEMUA database ke stelan original (293 klien asli)? Semua perubahan akan hilang.', { confirmLabel: 'Ya, Reset Semua' });
    if (!ok) return;
    try {
      showToast('Mengembalikan seluruh data ke stelan original...');
      const res = await resetDatabase();
      if (res.success) {
        showToast(res.message || 'Database berhasil di-reset!');
        await loadData();
      }
    } catch (e) {
      showToast('Gagal reset database');
    }
  };

  const handleClearPhone = async (id) => {
    const ok = await askConfirm('Hapus Nomor Telepon', 'Yakin ingin mengosongkan nomor telepon klien ini (privasi testing)?', { confirmLabel: 'Ya, Hapus' });
    if (!ok) return;
    try {
      const res = await clearClientPhone(id);
      if (res.success) {
        showToast('Nomor telepon berhasil dihapus');
        setClients((prev) => prev.map((c) => (c.id === id ? { ...c, phone: '-' } : c)));
      }
    } catch (e) {
      showToast('Gagal menghapus nomor telepon');
    }
  };

  const handleResetSingleClient = async (id) => {
    const ok = await askConfirm('Reset Klien', 'Kembalikan data klien ini ke versi original awal?', { confirmLabel: 'Ya, Reset' });
    if (!ok) return;
    try {
      const res = await resetSingleClient(id);
      if (res.success) {
        showToast('Data klien dikembalikan ke versi original');
        setClients((prev) => prev.map((c) => (c.id === id ? res.client : c)));
      }
    } catch (e) {
      showToast('Gagal reset klien');
    }
  };

  const handleSaveClient = async (arg1, arg2) => {
    try {
      if (arg2 !== undefined) {
        // Mode edit: arg1 = id, arg2 = payload
        await updateClient(arg1, arg2);
        showToast('Perubahan data klien berhasil disimpan!');
      } else {
        // Mode tambah: arg1 = payload
        await addNewClient(arg1);
        showToast('Klien baru berhasil ditambahkan!');
      }
      setIsAddModalOpen(false);
      setEditingClient(null);
      await loadData();
    } catch (e) {
      showToast('Gagal menyimpan data klien');
      throw e;
    }
  };

  const handleSimulateTicket = async () => {
    try {
      showToast('Mengirim simulasi pesan WhatsApp masuk...');
      const res = await simulateIncomingTicket();
      if (res.id) {
        showToast('Tiket WhatsApp berhasil disimulasikan!');
        await loadData();
      }
    } catch (e) {
      showToast('Gagal simulasi tiket');
    }
  };

  const handleSendTestWa = async (msg) => {
    try {
      showToast('Mengirim pesan WhatsApp (dry-run/teknisi)...');
      const res = await sendTestWhatsApp(msg);
      if (res.success) {
        showToast('Testing WhatsApp berhasil: ' + res.message);
      } else {
        showToast('Testing WhatsApp gagal: ' + (res.error || 'Ditolak'));
      }
    } catch (e) {
      showToast('Koneksi endpoint WhatsApp gagal');
    }
  };

  if (!authToken || !currentUser) {
    return (
      <>
        <LoginView
          onLoginSuccess={handleLoginSuccess}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <Toast toasts={toasts} />
      </>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar
        activeView={activeView}
        onSwitchView={(v) => {
          setActiveView(v);
          setActiveQuadrantFilter(null);
          setIsMobileSidebarOpen(false);
        }}
        onQuickFilterStatus={(status) => {
          setActiveView('dashboard');
          setActiveTab(status);
          setActiveQuadrantFilter(null);
          setCurrentPage(1);
          setIsMobileSidebarOpen(false);
        }}
        counts={kpiCounts}
        theme={theme}
        onToggleTheme={toggleTheme}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenChangePassword={() => setIsChangePwModalOpen(true)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onExportCsv={handleExportCsv}
        onResetOriginal={handleResetOriginal}
        currentUser={currentUser}
        onOpenImportCsv={() => setIsImportCsvOpen(true)}
      />

      <main className="app-main" id="mainContent">
        <Header
          searchQuery={searchQuery}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          onExportCsv={handleExportCsv}
          onResetOriginal={handleResetOriginal}
          onOpenAddModal={() => setIsAddModalOpen(true)}
          currentUser={currentUser}
          onLogout={handleLogout}
          onRefreshData={handleManualSync}
          isSyncing={isSyncing}
          notifMuted={notifMuted}
          onToggleNotifMute={toggleNotifMute}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
        />

        <div className="app-content">
          {activeView === 'dashboard' && (
            <section id="view-dashboard" className="view-pane active">
              <KpiGrid
                counts={kpiCounts}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  setActiveQuadrantFilter(null);
                  setCurrentPage(1);
                }}
              />

              <TriageBanner
                tickets={tickets}
                onOpenTickets={() => setActiveView('tickets')}
                onQuickRemote={handleQuickRemoteLatest}
              />

              <VisualCharts
                clients={clients}
                theme={theme}
                activeMonthFilter={activeMonthFilter}
                onFilterMonth={handleFilterMonth}
                onResetMonthFilter={handleResetMonthFilter}
                activeProductFilter={productFilter}
                onFilterProduct={handleFilterProduct}
                onResetProductFilter={handleResetProductFilter}
              />

              <MasterTable
                clients={filteredClients}
                tickets={tickets}
                isLoading={!hasLoadedOnce}
                activeTab={activeTab}
                onSelectTab={(t) => {
                  setActiveTab(t);
                  setActiveQuadrantFilter(null);
                  setCurrentPage(1);
                }}
                productFilter={productFilter}
                onProductFilterChange={(p) => {
                  setProductFilter(p);
                  setCurrentPage(1);
                }}
                keyFilter={keyFilter}
                onKeyFilterChange={(k) => {
                  setKeyFilter(k);
                  setCurrentPage(1);
                }}
                pipelineFilter={pipelineFilter}
                onPipelineFilterChange={(p) => {
                  setPipelineFilter(p);
                  setCurrentPage(1);
                }}
                pipelineOptions={pipelineOptions}
                industryFilter={industryFilter}
                onIndustryFilterChange={(ind) => {
                  setIndustryFilter(ind);
                  setCurrentPage(1);
                }}
                industryOptions={industryOptions}
                currentPage={currentPage}
                onPageChange={(p) => setCurrentPage(p)}
                pageSize={15}
                onOpenClientDrawer={handleOpenClientDrawer}
                onQuickLaunchRemote={(c) =>
                  handleLaunchRemoteWithNotify({
                    clientName: c.name,
                    pic: c.pic,
                    phone: c.phone,
                    ultraviewerId: c.ultraviewerId,
                    ultraviewerPass: c.ultraviewerPass,
                    notifyClient: true
                  })
                }
                onOpenFollowUpModal={handleOpenFollowUpModal}
                density={density}
                onToggleDensity={toggleDensity}
                activeMonthFilter={activeMonthFilter}
                onResetMonthFilter={handleResetMonthFilter}
                activeQuadrantFilter={activeQuadrantFilter}
                onResetQuadrantFilter={() => setActiveQuadrantFilter(null)}
                searchQuery={searchQuery}
                onClearSearch={() => setSearchQuery('')}
                onResetAllFilters={handleResetAllFilters}
              />
            </section>
          )}

          {activeView === 'datascience' && (
            <DataScienceView
              clients={clients}
              tickets={tickets}
              theme={theme}
              activeQuadrantFilter={activeQuadrantFilter}
              onSelectQuadrant={handleSelectQuadrant}
              onShowToast={showToast}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsView tickets={tickets} theme={theme} />
          )}

          {activeView === 'tickets' && (
            <TicketsView
              tickets={tickets}
              onSimulateTicket={handleSimulateTicket}
              onLaunchRemoteWithNotify={handleLaunchRemoteWithNotify}
              onResolveTicket={handleResolveTicket}
              onOpenFollowUpModal={handleOpenFollowUpModal}
              onShowToast={showToast}
            />
          )}

          {activeView === 'sop' && (
            <SopView onSendTestWa={handleSendTestWa} />
          )}
        </div>
      </main>

      <ClientDrawer
        client={selectedClient}
        tickets={tickets}
        isOpen={isDrawerOpen}
        onClose={handleCloseClientDrawer}
        onClearPhone={handleClearPhone}
        onResetClient={handleResetSingleClient}
        onEditClient={() => {
          setEditingClient(selectedClient);
          setIsAddModalOpen(true);
        }}
        onLaunchRemoteWithNotify={handleLaunchRemoteWithNotify}
        onSaveServiceNote={handleSaveServiceNote}
        onOpenFollowUpModal={handleOpenFollowUpModal}
        onShowToast={showToast}
      />

      <ClientModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingClient(null);
        }}
        onSaveClient={handleSaveClient}
        initialData={editingClient}
        onShowToast={showToast}
      />

      <WhatsAppFollowUpModal
        isOpen={isFollowUpModalOpen}
        client={followUpClient}
        onClose={() => setIsFollowUpModalOpen(false)}
        onSendViaBot={handleSendViaBotModal}
        onShowToast={showToast}
      />

      <ChangePasswordModal
        isOpen={isChangePwModalOpen}
        onClose={() => setIsChangePwModalOpen(false)}
        onSubmit={handleChangePassword}
        onShowToast={showToast}
      />

      <ConfirmModal
        confirmState={confirmState}
        onConfirm={handleConfirmOk}
        onCancel={handleConfirmCancel}
      />

      <ImportCsvModal
        isOpen={isImportCsvOpen}
        onClose={() => setIsImportCsvOpen(false)}
        onImport={handleImportClients}
        onShowToast={showToast}
      />

      <MobileBottomNav
        activeView={activeView}
        onSwitchView={(v) => {
          setActiveView(v);
          setActiveQuadrantFilter(null);
        }}
        ticketCount={tickets.filter((t) => t.status !== 'Selesai').length}
        urgentCount={kpiCounts.urgent}
        onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
      />

      <Toast toasts={toasts} />
    </div>
  );
}
