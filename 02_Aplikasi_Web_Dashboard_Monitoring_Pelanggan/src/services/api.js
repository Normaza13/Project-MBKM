// ==========================================================================
// API SERVICE LAYER WITH DATABASE AUTHENTICATION INTEGRATION
// Handles communication with the Python backend server (/api/*)
// ==========================================================================

const TOKEN_KEY = 'zahir_auth_token';
const USER_KEY = 'zahir_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function setStoredSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function getAuthHeaders() {
  const token = getStoredToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// --------------------------------------------------------------------------
// Auth API Endpoints
// --------------------------------------------------------------------------
export async function loginUser(username, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Username atau password salah.');
  }
  setStoredSession(data.token, data.user);
  return data;
}

export async function logoutUser() {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders()
    });
  } catch (e) {
    // Ignore network error on logout
  } finally {
    clearStoredSession();
  }
}

export async function getAuthProfile() {
  const res = await fetch('/api/auth/me', {
    headers: getAuthHeaders()
  });
  if (res.status === 401) {
    clearStoredSession();
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) throw new Error('Failed to fetch auth profile');
  return res.json();
}

export async function changePassword(oldPassword, newPassword) {
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ old_password: oldPassword, new_password: newPassword })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Gagal mengganti password.');
  }
  return data;
}

// --------------------------------------------------------------------------
// Data Endpoints (Protected by Bearer Token)
// --------------------------------------------------------------------------
export async function fetchClients() {
  const res = await fetch('/api/clients', {
    headers: getAuthHeaders()
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) throw new Error('Failed to fetch clients');
  return res.json();
}

export async function fetchTickets() {
  const res = await fetch('/api/tickets', {
    headers: getAuthHeaders()
  });
  if (res.status === 401) {
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) throw new Error('Failed to fetch tickets');
  return res.json();
}

export async function fetchServerStatus() {
  const res = await fetch('/api/status', {
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error('Failed to fetch server status');
  return res.json();
}

export async function launchRemote(clientName, id, pass) {
  const res = await fetch('/api/remote/launch', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      client_name: clientName,
      id: id || '',
      pass: pass || ''
    })
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function fetchFakturSummary() {
  const res = await fetch('/api/faktur/summary', {
    headers: getAuthHeaders()
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Gagal memuat ringkasan faktur');
  return res.json();
}

export async function fetchClientFaktur(clientId) {
  const res = await fetch(`/api/faktur/client/${clientId}`, {
    headers: getAuthHeaders()
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Gagal memuat faktur klien');
  return res.json();
}

export async function resetDatabase() {
  const res = await fetch('/api/clients/reset', {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function resetSingleClient(id) {
  const res = await fetch(`/api/clients/${id}/reset`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function clearClientPhone(id) {
  const res = await fetch(`/api/clients/${id}/clear-phone`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function addNewClient(clientData) {
  const res = await fetch('/api/clients', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(clientData)
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to add client');
  return res.json();
}

export async function importClients(clients) {
  const res = await fetch('/api/clients/import', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(clients)
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Gagal import klien.');
  }
  return res.json();
}

export async function simulateIncomingTicket() {
  const sim = {
    clientId: 1,
    clientName: "PT Surya Cemerlang Abadi",
    phone: "6281100000001",
    rawMessage: "Mas komputer kasir habis diinstal ulang Windows, Zahir minta registrasi lagi dongle HASP gak kebaca. Tolong remotin ya mas. ID UltraViewer: 111 222 333 pass: demo1234",
    subAgent: "CS Technical Support"
  };
  const res = await fetch('/api/tickets', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(sim)
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function sendWhatsAppMessage(phone, message) {
  const res = await fetch('/api/whatsapp/send', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      phone: phone || '',
      message: message || '',
      dry_run: false
    })
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}

export async function updateClient(id, data) {
  const res = await fetch(`/api/clients/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data)
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to update client');
  return res.json();
}

export async function updateTicket(id, data) {
  const res = await fetch(`/api/tickets/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(data)
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  if (!res.ok) throw new Error('Failed to update ticket');
  return res.json();
}

export async function sendTestWhatsApp(msg) {
  const res = await fetch('/api/whatsapp/send', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      phone: "6281100000001",
      message: msg,
      dry_run: true
    })
  });
  if (res.status === 401) throw new Error('UNAUTHORIZED');
  return res.json();
}
