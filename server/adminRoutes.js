const express = require('express');
const { auth, db, FieldValue } = require('./firebaseAdmin');

const router = express.Router();

const COLLECTIONS = {
  authUsers: 'users',
  players: 'players',
  transactions: 'transactions',
  auditLogs: 'audit_logs',
  matches: 'matches'
};
const MAX_BALANCE_ADJUSTMENT = 1000000;

function parseNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function parsePositiveAdjustment(value) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_BALANCE_ADJUSTMENT) return null;
  return n;
}

function buildSuspiciousAlerts(transactions, matches) {
  const alerts = [];
  const txByUser = new Map();

  transactions.forEach((tx) => {
    const arr = txByUser.get(tx.uid) || [];
    arr.push(tx);
    txByUser.set(tx.uid, arr);

    if (Math.abs(parseNumber(tx.amount)) >= 50000) {
      alerts.push({ type: 'absurd_gain', uid: tx.uid, message: `Transação muito alta (${tx.amount})`, at: tx.createdAt || null });
    }
  });

  txByUser.forEach((items, uid) => {
    const rewards = items.filter((i) => i.type === 'reward').length;
    if (rewards >= 5) {
      alerts.push({ type: 'multi_reward_chain', uid, message: `Múltiplas rewards seguidas (${rewards})`, at: items[0]?.createdAt || null });
    }
  });

  const matchesByUser = new Map();
  matches.forEach((match) => {
    const uid = match.uid || match.playerUid;
    if (!uid) return;
    const count = (matchesByUser.get(uid) || 0) + 1;
    matchesByUser.set(uid, count);
  });

  matchesByUser.forEach((count, uid) => {
    if (count >= 20) {
      alerts.push({ type: 'match_spam', uid, message: `Possível spam de partidas (${count})`, at: null });
    }
  });

  return alerts;
}

async function requireAdmin(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Token ausente.' });
    }

    const decoded = await auth.verifyIdToken(token);
    const userDoc = await db.collection(COLLECTIONS.authUsers).doc(decoded.uid).get();
    const role = userDoc.exists ? userDoc.data()?.role : null;

    if (decoded.admin !== true && role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado.' });
    }

    req.adminUser = {
      uid: decoded.uid,
      email: decoded.email || null,
      role: role || (decoded.admin ? 'admin' : 'user')
    };

    next();
  } catch (error) {
    console.error('[admin] Falha na autenticação:', error.message);
    res.status(401).json({ error: 'Autenticação inválida.' });
  }
}

router.use(requireAdmin);

router.get('/', (_req, res) => {
  res.sendFile('admin.html', { root: 'client' });
});

router.get('/dashboard', async (_req, res) => {
  try {
    const [playersSnap, txSnap, matchesSnap] = await Promise.all([
      db.collection(COLLECTIONS.players).get(),
      db.collection(COLLECTIONS.transactions).orderBy('createdAt', 'desc').limit(200).get(),
      db.collection(COLLECTIONS.matches).orderBy('createdAt', 'desc').limit(200).get()
    ]);

    const players = playersSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    const transactions = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const matches = matchesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const totalCoins = players.reduce((acc, u) => acc + parseNumber(u.coins), 0);
    const onlineUsers = players.filter((u) => u.online === true).length;
    const suspiciousAlerts = buildSuspiciousAlerts(transactions, matches);

    suspiciousAlerts.slice(0, 20).forEach((alert) => {
      console.warn('[admin][alerta]', alert.type, alert.uid, alert.message);
    });

    res.json({
      totalUsers: players.length,
      onlineUsers,
      totalCoins,
      recentMatches: matches.slice(0, 20),
      recentTransactions: transactions.slice(0, 20),
      suspiciousAlerts: suspiciousAlerts.slice(0, 50)
    });
  } catch (error) {
    console.error('[admin] Erro dashboard:', error);
    res.status(500).json({ error: 'Erro ao carregar dashboard.' });
  }
});

router.get('/users', async (req, res) => {
  try {
    const q = (req.query.q || '').toString().trim().toLowerCase().slice(0, 100);
    const snap = await db.collection(COLLECTIONS.players).limit(500).get();
    let users = snap.docs.map((doc) => ({ uid: doc.id, ...doc.data() }));

    if (q) {
      users = users.filter((user) => {
        const email = (user.email || '').toLowerCase();
        const name = (user.displayName || user.name || user.nickname || '').toLowerCase();
        const uid = (user.uid || '').toLowerCase();
        return email.includes(q) || name.includes(q) || uid.includes(q);
      });
    }

    res.json({ users });
  } catch (error) {
    console.error('[admin] Erro /users:', error);
    res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

router.get('/user/:uid', async (req, res) => {
  try {
    const uid = typeof req.params.uid === 'string' ? req.params.uid.trim() : '';
    if (!uid || uid.length > 128) return res.status(400).json({ error: 'UID inválido.' });
    const doc = await db.collection(COLLECTIONS.players).doc(uid).get();
    if (!doc.exists) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json({ user: { uid: doc.id, ...doc.data() } });
  } catch (error) {
    console.error('[admin] Erro /user/:uid:', error);
    res.status(500).json({ error: 'Erro ao buscar usuário.' });
  }
});

async function adjustBalance(req, res, signal) {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const { uid, amount, reason } = body;
  const delta = parsePositiveAdjustment(amount);
  if (typeof uid !== 'string' || uid.trim().length === 0 || uid.trim().length > 128 || delta === null) {
    return res.status(400).json({ error: 'uid/amount inválidos.' });
  }

  try {
    const targetUid = uid.trim();
    const playerRef = db.collection(COLLECTIONS.players).doc(targetUid);
    const transactionRef = db.collection(COLLECTIONS.transactions).doc();
    const auditRef = db.collection(COLLECTIONS.auditLogs).doc();
    const type = signal === 1 ? 'admin_adjust_add' : 'admin_adjust_remove';
    const action = signal === 1 ? 'add_coins' : 'remove_coins';
    const signedAmount = signal === 1 ? delta : -delta;
    const safeReason = typeof reason === 'string' ? reason.trim().slice(0, 500) || null : null;

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists) throw new Error('user_not_found');

      const user = snap.data();
      const before = Number.isSafeInteger(Number(user.coins)) && Number(user.coins) >= 0
        ? Number(user.coins)
        : 0;
      const after = signal === 1 ? before + delta : Math.max(0, before - delta);
      if (!Number.isSafeInteger(after)) throw new Error('balance_overflow');

      const timestamp = FieldValue.serverTimestamp();
      tx.update(playerRef, { coins: after, updatedAt: timestamp });
      tx.create(transactionRef, {
        uid: targetUid,
        type,
        amount: signedAmount,
        balanceBefore: before,
        balanceAfter: after,
        source: 'admin_panel',
        createdAt: timestamp
      });
      tx.create(auditRef, {
        adminUid: req.adminUser.uid,
        action,
        targetUid,
        before: { coins: before },
        after: { coins: after },
        reason: safeReason,
        createdAt: timestamp
      });

      return { before, after };
    });

    res.json({ ok: true, before: result.before, after: result.after });
  } catch (error) {
    if (error.message === 'user_not_found') return res.status(404).json({ error: 'Usuário não encontrado.' });
    if (error.message === 'balance_overflow') return res.status(400).json({ error: 'Saldo excederia o limite seguro.' });
    console.error('[admin] Erro ajuste saldo:', error);
    res.status(500).json({ error: 'Falha ao ajustar saldo.' });
  }
}
router.post('/add-coins', (req, res) => adjustBalance(req, res, 1));
router.post('/remove-coins', (req, res) => adjustBalance(req, res, -1));

router.post('/ban-user', async (req, res) => {
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const { uid, banned, reason } = body;
  if (typeof uid !== 'string' || !uid.trim() || uid.trim().length > 128 || typeof banned !== 'boolean') {
    return res.status(400).json({ error: 'uid/banned inválidos.' });
  }

  try {
    const targetUid = uid.trim();
    const playerRef = db.collection(COLLECTIONS.players).doc(targetUid);
    const auditRef = db.collection(COLLECTIONS.auditLogs).doc();
    const safeReason = typeof reason === 'string' ? reason.trim().slice(0, 500) || null : null;

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists) throw new Error('user_not_found');

      const before = snap.data()?.banned === true;
      const timestamp = FieldValue.serverTimestamp();
      tx.update(playerRef, { banned, updatedAt: timestamp });
      tx.create(auditRef, {
        adminUid: req.adminUser.uid,
        action: banned ? 'ban_user' : 'unban_user',
        targetUid,
        before: { banned: before },
        after: { banned },
        reason: safeReason,
        createdAt: timestamp
      });
      return { before };
    });

    res.json({ ok: true, before: result.before, banned });
  } catch (error) {
    if (error.message === 'user_not_found') return res.status(404).json({ error: 'Usuário não encontrado.' });
    console.error('[admin] Erro ban-user:', error);
    res.status(500).json({ error: 'Falha ao atualizar banimento.' });
  }
});
router.get('/transactions', async (_req, res) => {
  try {
    const snap = await db.collection(COLLECTIONS.transactions).orderBy('createdAt', 'desc').limit(200).get();
    res.json({ transactions: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (error) {
    console.error('[admin] Erro transactions:', error);
    res.status(500).json({ error: 'Erro ao listar transações.' });
  }
});

router.get('/audit-logs', async (_req, res) => {
  try {
    const snap = await db.collection(COLLECTIONS.auditLogs).orderBy('createdAt', 'desc').limit(300).get();
    res.json({ logs: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (error) {
    console.error('[admin] Erro audit-logs:', error);
    res.status(500).json({ error: 'Erro ao listar logs.' });
  }
});

module.exports = router;
