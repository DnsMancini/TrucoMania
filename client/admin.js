const firebaseConfig = window.__TRUCOMANIA_CONFIG__?.firebaseConfig || {};
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

const state = { users: [], refreshing: false, refreshTimer: null };

async function authHeader() {
  const user = firebase.auth().currentUser;
  if (!user) throw new Error('Faça login com a conta autorizada.');
  const token = await user.getIdToken(true);
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function api(path, options = {}) {
  const headers = await authHeader();
  const response = await fetch(path, { ...options, headers: { ...headers, ...(options.headers || {}) }, cache: 'no-store' });
  if (!response.ok) {
    let message = 'Não foi possível concluir a operação.';
    try { message = (await response.json()).error || message; } catch {}
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value) {
  return number(value).toLocaleString('pt-BR');
}

function formatDate(value) {
  if (!value) return '—';
  let date;
  if (typeof value?.toDate === 'function') date = value.toDate();
  else if (typeof value === 'object' && value._seconds) date = new Date(value._seconds * 1000);
  else if (typeof value === 'object' && value.seconds) date = new Date(value.seconds * 1000);
  else date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR');
}

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.toggle('toast-error', isError);
  toast.hidden = false;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => { toast.hidden = true; }, 4500);
}

function safeAvatarUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['firebasestorage.googleapis.com', 'storage.googleapis.com'].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}

function avatarMarkup(user) {
  const url = safeAvatarUrl(user.avatarUrl);
  if (url) return `<img class="player-avatar" src="${escapeHtml(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(document.createTextNode('🎮'))">`;
  return `<span class="player-avatar avatar-fallback">${escapeHtml(user.avatar || '🎮')}</span>`;
}

function renderStats(data) {
  document.getElementById('statUsers').textContent = formatNumber(data.totalUsers);
  document.getElementById('statOnline').textContent = formatNumber(data.onlineUsers);
  document.getElementById('statCoins').textContent = formatNumber(data.totalCoins);
  document.getElementById('statAlerts').textContent = formatNumber(data.suspiciousAlerts?.length || 0);
}

function renderUsers() {
  const query = document.getElementById('search').value.trim().toLowerCase();
  const filter = document.getElementById('playerFilter').value;
  const users = state.users.filter((user) => {
    const matchesQuery = !query || [user.nickname, user.displayName, user.name, user.email, user.uid].some((v) => String(v || '').toLowerCase().includes(query));
    const matchesFilter = filter === 'all' || (filter === 'online' && user.online === true) || (filter === 'banned' && user.banned === true) || (filter === 'active' && user.banned !== true);
    return matchesQuery && matchesFilter;
  });
  const tbody = document.querySelector('#usersTable tbody');
  tbody.innerHTML = users.map((user) => {
    const uid = escapeHtml(user.uid);
    const nickname = escapeHtml(user.nickname || user.displayName || user.name || 'Jogador sem nickname');
    const status = user.banned === true ? '<span class="status-badge status-banned">Banido</span>' : user.online === true ? '<span class="status-badge status-online">Online</span>' : '<span class="status-badge status-offline">Offline</span>';
    return `<tr>
      <td><div class="player-cell">${avatarMarkup(user)}<span><strong>${nickname}</strong><small>${escapeHtml(user.rank || 'Sem rank')}</small></span></div></td>
      <td class="mono uid-cell" title="${uid}">${uid}</td>
      <td>${escapeHtml(user.email || '—')}</td>
      <td class="numeric">${formatNumber(user.coins)}</td><td class="numeric">${formatNumber(user.gems)}</td>
      <td>${escapeHtml(user.rank || '—')}</td><td>${status}</td>
      <td><div class="action-group">
        <button class="button button-small button-secondary" data-action="details" data-uid="${uid}">Ver</button>
        <button class="button button-small button-secondary" data-action="coins" data-mode="1" data-uid="${uid}">+ Moedas</button>
        <button class="button button-small button-secondary" data-action="coins" data-mode="-1" data-uid="${uid}">− Moedas</button>
        <button class="button button-small ${user.banned ? 'button-success' : 'button-danger'}" data-action="ban" data-banned="${user.banned ? 'false' : 'true'}" data-uid="${uid}">${user.banned ? 'Desbanir' : 'Banir'}</button>
      </div></td>
    </tr>`;
  }).join('');
  document.getElementById('playerCount').textContent = `${formatNumber(users.length)} jogador(es)`;
  document.getElementById('usersEmpty').hidden = users.length > 0;
}

function renderAlerts(alerts = []) {
  const list = document.getElementById('alertsList');
  if (!alerts.length) {
    list.innerHTML = '<p class="empty-state">Nenhum alerta identificado neste momento.</p>';
    return;
  }
  list.innerHTML = alerts.map((alert) => `<article class="activity-item alert-item">
    <span class="alert-symbol">!</span><div><strong>${escapeHtml(alert.message || alert.type || 'Atividade suspeita')}</strong><small>UID: <span class="mono">${escapeHtml(alert.uid || '—')}</span> · ${formatDate(alert.at)}</small></div>
    <span class="status-badge status-review">Revisar</span>
  </article>`).join('');
}

function renderTransactions(items = []) {
  const body = document.getElementById('transactionsBody');
  body.innerHTML = items.slice(0, 30).map((item) => `<tr>
    <td><span class="type-pill">${escapeHtml(item.type || 'movimentação')}</span></td>
    <td class="mono uid-cell">${escapeHtml(item.uid || '—')}</td>
    <td class="numeric ${number(item.amount) < 0 ? 'negative' : 'positive'}">${number(item.amount) > 0 ? '+' : ''}${formatNumber(item.amount)}</td>
    <td>${formatDate(item.createdAt)}</td>
  </tr>`).join('');
  document.getElementById('transactionsEmpty').hidden = items.length > 0;
}

function renderAuditLogs(items = []) {
  const body = document.getElementById('auditBody');
  body.innerHTML = items.slice(0, 40).map((item) => `<tr>
    <td><span class="type-pill">${escapeHtml(item.action || 'ação')}</span></td>
    <td class="mono uid-cell">${escapeHtml(item.adminUid || '—')}</td>
    <td class="mono uid-cell">${escapeHtml(item.targetUid || '—')}</td>
    <td class="reason-cell">${escapeHtml(item.reason || 'Sem justificativa informada')}</td>
    <td>${formatDate(item.createdAt)}</td>
  </tr>`).join('');
  document.getElementById('auditEmpty').hidden = items.length > 0;
}

function renderMatches(items = []) {
  const list = document.getElementById('matchesList');
  if (!items.length) {
    list.innerHTML = '<p class="empty-state">Nenhum registro de partida disponível. O servidor ainda precisa persistir as partidas encerradas para alimentar este histórico.</p>';
    return;
  }
  list.innerHTML = items.slice(0, 20).map((match) => `<article class="activity-item"><span class="match-symbol">♠</span><div><strong>${escapeHtml(match.roomId || match.id || 'Partida')}</strong><small>${formatDate(match.createdAt)} · ${escapeHtml(match.status || 'Registro encontrado')}</small></div><span class="type-pill">${escapeHtml(match.winner || 'Resultado não informado')}</span></article>`).join('');
}

async function loadUsers() {
  const q = document.getElementById('search').value.trim();
  const data = await api(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  state.users = Array.isArray(data.users) ? data.users : [];
  renderUsers();
}

async function refreshAll() {
  if (state.refreshing) return;
  state.refreshing = true;
  const button = document.getElementById('refreshAll');
  button.disabled = true;
  button.textContent = 'Atualizando...';
  try {
    const [dash, tx, logs, userData] = await Promise.all([
      api('/admin/dashboard'),
      api('/admin/transactions'),
      api('/admin/audit-logs'),
      api('/admin/users')
    ]);
    renderStats(dash);
    renderAlerts(dash.suspiciousAlerts || []);
    renderTransactions(tx.transactions || []);
    renderAuditLogs(logs.logs || []);
    renderMatches(dash.recentMatches || []);
    state.users = Array.isArray(userData.users) ? userData.users : [];
    renderUsers();
    showToast('Dados atualizados.');
  } finally {
    state.refreshing = false;
    button.disabled = false;
    button.textContent = '↻ Atualizar dados';
  }
}

async function showUserDetails(uid) {
  const data = await api(`/admin/user/${encodeURIComponent(uid)}`);
  const user = data.user || {};
  document.getElementById('userDetails').innerHTML = `
    <p class="eyebrow">PERFIL DO JOGADOR</p><h2>${escapeHtml(user.nickname || user.displayName || user.name || 'Jogador')}</h2>
    <dl class="details-grid">
      <dt>UID</dt><dd class="mono">${escapeHtml(user.uid)}</dd>
      <dt>E-mail</dt><dd>${escapeHtml(user.email || '—')}</dd>
      <dt>Moedas</dt><dd>${formatNumber(user.coins)}</dd>
      <dt>Gems</dt><dd>${formatNumber(user.gems)}</dd>
      <dt>Rank</dt><dd>${escapeHtml(user.rank || '—')}</dd>
      <dt>Vitórias</dt><dd>${formatNumber(user.wins)}</dd>
      <dt>Derrotas</dt><dd>${formatNumber(user.losses)}</dd>
      <dt>Status</dt><dd>${user.banned === true ? 'Banido' : user.online === true ? 'Online' : 'Offline'}</dd>
    </dl>`;
  document.getElementById('userDialog').showModal();
}

async function changeCoins(uid, mode) {
  const raw = window.prompt('Quantidade de moedas para ajustar:');
  if (raw === null) return;
  const amount = Number(raw);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000) {
    showToast('Informe uma quantidade inteira entre 1 e 1.000.000.', true);
    return;
  }
  const reason = window.prompt('Motivo do ajuste (obrigatório):');
  if (!reason || !reason.trim()) {
    showToast('O motivo é obrigatório para registrar a auditoria.', true);
    return;
  }
  await api(mode === 1 ? '/admin/add-coins' : '/admin/remove-coins', {
    method: 'POST', body: JSON.stringify({ uid, amount, reason: reason.trim() })
  });
  await refreshAll();
  showToast('Saldo atualizado e ação registrada na auditoria.');
}

async function toggleBan(uid, banned) {
  const reason = window.prompt(banned ? 'Motivo do banimento (obrigatório):' : 'Motivo do desbanimento (obrigatório):');
  if (!reason || !reason.trim()) {
    showToast('O motivo é obrigatório para registrar a auditoria.', true);
    return;
  }
  const verb = banned ? 'banir' : 'desbanir';
  if (!window.confirm(`Confirma ${verb} este jogador?`)) return;
  await api('/admin/ban-user', { method: 'POST', body: JSON.stringify({ uid, banned, reason: reason.trim() }) });
  await refreshAll();
  showToast(banned ? 'Jogador banido.' : 'Jogador desbanido.');
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, uid } = button.dataset;
  button.disabled = true;
  try {
    if (action === 'details') await showUserDetails(uid);
    else if (action === 'coins') await changeCoins(uid, Number(button.dataset.mode));
    else if (action === 'ban') await toggleBan(uid, button.dataset.banned === 'true');
  } catch (error) {
    console.error('[admin-ui] ação falhou:', error);
    showToast(error.message || 'A ação falhou.', true);
  } finally {
    button.disabled = false;
  }
});

function showAdminAccessMessage(message) {
  const element = document.getElementById('adminAccessMessage');
  if (!element) return;
  element.hidden = false;
  element.textContent = message;
}

firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    showAdminAccessMessage('Entre no TrucoMania com a conta autorizada e depois abra novamente o painel.');
    return;
  }
  try {
    await refreshAll();
    if (state.refreshTimer) window.clearInterval(state.refreshTimer);
    state.refreshTimer = window.setInterval(() => refreshAll().catch((error) => {
      console.error('[admin-ui] atualização automática falhou:', error);
      if (error.status === 401 || error.status === 403) showAdminAccessMessage('Sua sessão administrativa não está mais autorizada. Atualize a página e entre novamente.');
    }), 30000);
  } catch (error) {
    console.error('[admin-ui] erro:', error);
    if (error.status === 403) {
      showAdminAccessMessage(`Sua conta está autenticada, mas não possui permissão de administrador ou está bloqueada. UID: ${user.uid}.`);
    } else if (error.status === 401) {
      showAdminAccessMessage('Não foi possível validar sua sessão. Entre novamente no jogo e tente abrir o painel.');
    } else {
      showAdminAccessMessage(error.message || 'Não foi possível carregar o painel.');
    }
  }
});

document.getElementById('refreshAll').addEventListener('click', () => refreshAll().catch((error) => showToast(error.message, true)));
document.getElementById('refreshUsers').addEventListener('click', () => loadUsers().catch((error) => showToast(error.message, true)));
document.getElementById('search').addEventListener('input', () => renderUsers());
document.getElementById('playerFilter').addEventListener('change', renderUsers);
