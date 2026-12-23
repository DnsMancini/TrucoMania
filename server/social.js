const { db } = require('./firebaseAdmin');

const friendOnline = new Map();

const SOCIAL_RATE_LIMITS = {
  getFriends: { windowMs: 10000, max: 10 },
  searchPlayers: { windowMs: 10000, max: 10 },
  addFriend: { windowMs: 60000, max: 5 },
  respondFriend: { windowMs: 10000, max: 10 },
  removeFriend: { windowMs: 10000, max: 10 }
};

function requireSocialAccess(socket, eventName, callback) {
  if (!socket.user?.uid || socket.user.banned === true) {
    callback?.({ error: socket.user?.banned ? 'Conta banida.' : 'Não autenticado.' });
    return false;
  }

  const limit = SOCIAL_RATE_LIMITS[eventName];
  if (!limit) return true;
  if (!socket.socialRateLimits) socket.socialRateLimits = new Map();

  const now = Date.now();
  const state = socket.socialRateLimits.get(eventName);
  if (!state || now - state.startedAt >= limit.windowMs) {
    socket.socialRateLimits.set(eventName, { startedAt: now, count: 1 });
    return true;
  }

  state.count += 1;
  if (state.count <= limit.max) return true;
  callback?.({ error: 'Muitas solicitações. Aguarde um momento.' });
  return false;
}

function normalizeNickname(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, 15);
}

function pairId(a, b) {
  return [a, b].sort().join('_');
}

function publicPlayer(uid, data = {}) {
  return {
    uid,
    nickname: data.nickname || 'Jogador',
    avatar: data.avatar || (data.nickname ? data.nickname.charAt(0).toUpperCase() : 'J'),
    avatarUrl: data.avatarUrl || null
  };
}

function markOnline(uid) {
  if (!uid) return;
  friendOnline.set(uid, (friendOnline.get(uid) || 0) + 1);
}

function markOffline(uid) {
  if (!uid) return;
  const count = (friendOnline.get(uid) || 1) - 1;
  if (count <= 0) friendOnline.delete(uid);
  else friendOnline.set(uid, count);
}

function isOnline(uid) {
  return friendOnline.has(uid);
}

async function getPlayer(uid) {
  const snap = await db.collection('players').doc(uid).get();
  return snap.exists ? snap.data() : null;
}

async function getFriendships(uid) {
  const [aSnap, bSnap] = await Promise.all([
    db.collection('friendships').where('uidA', '==', uid).get(),
    db.collection('friendships').where('uidB', '==', uid).get()
  ]);
  const docs = new Map();
  aSnap.forEach(doc => docs.set(doc.id, doc));
  bSnap.forEach(doc => docs.set(doc.id, doc));
  return Array.from(docs.values());
}

async function emitFriendList(socket) {
  const uid = socket.user?.uid;
  if (!uid) return;
  const docs = await getFriendships(uid);
  const friends = [];
  const requests = [];

  for (const doc of docs) {
    const data = doc.data();
    const otherUid = data.uidA === uid ? data.uidB : data.uidA;
    const other = await getPlayer(otherUid);
    if (!other) continue;

    if (data.status === 'accepted') {
      friends.push({
        ...publicPlayer(otherUid, other),
        online: isOnline(otherUid),
        status: isOnline(otherUid) ? 'online' : 'offline'
      });
    } else if (data.status === 'pending' && data.requesterUid !== uid) {
      requests.push({
        requestId: doc.id,
        ...publicPlayer(otherUid, other),
        createdAt: data.createdAt || null
      });
    }
  }

  socket.emit('friendsUpdate', { friends, requests });
}

function notifyUser(io, uid, event, payload) {
  io.sockets.sockets.forEach(s => {
    if (s.user?.uid === uid) s.emit(event, payload);
  });
}

function attachSocialHandlers(io) {
  io.on('connection', socket => {
    let presenceMarked = false;
    const refreshPresence = async () => {
      if (!socket.connected || !socket.user?.uid || socket.user.banned === true || presenceMarked) return;
      presenceMarked = true;
      markOnline(socket.user.uid);
      try { await emitFriendList(socket); } catch (error) { console.error('[social] friends list:', error.message); }
    };

    // O core autentica o token no mesmo evento. O pequeno atraso permite que
    // socket.user seja preenchido antes de registrarmos a presença.
    socket.on('authenticate', () => {
      setTimeout(refreshPresence, 100);
    });

    socket.on('getFriends', async (callback) => {
      if (!requireSocialAccess(socket, 'getFriends', callback)) return;
      try {
        await emitFriendList(socket);
        callback?.({ ok: true });
      } catch (error) {
        console.error('[social] getFriends:', error.message);
        callback?.({ error: 'Não foi possível carregar os amigos.' });
      }
    });

    socket.on('searchPlayers', async (payload, callback) => {
      if (!requireSocialAccess(socket, 'searchPlayers', callback)) return;
      const nickname = normalizeNickname(payload?.nickname);
      if (nickname.length < 3) return callback?.({ error: 'Digite pelo menos 3 caracteres.' });

      try {
        const snap = await db.collection('players').where('nickname', '==', nickname).limit(10).get();
        const players = [];
        snap.forEach(doc => {
          if (doc.id !== socket.user.uid) {
            players.push({ ...publicPlayer(doc.id, doc.data()), online: isOnline(doc.id) });
          }
        });
        callback?.({ ok: true, players });
      } catch (error) {
        console.error('[social] searchPlayers:', error.message);
        callback?.({ error: 'Não foi possível pesquisar jogadores.' });
      }
    });

    socket.on('addFriend', async (payload, callback) => {
      if (!requireSocialAccess(socket, 'addFriend', callback)) return;
      const uid = socket.user.uid;
      const targetUid = typeof payload?.uid === 'string' ? payload.uid : '';
      if (!targetUid || targetUid === uid) return callback?.({ error: 'Jogador inválido.' });

      try {
        const target = await getPlayer(targetUid);
        if (!target) return callback?.({ error: 'Jogador não encontrado.' });
        const id = pairId(uid, targetUid);
        const ref = db.collection('friendships').doc(id);
        const existing = await ref.get();
        if (existing.exists) {
          const current = existing.data();
          if (current.status === 'accepted') return callback?.({ error: 'Vocês já são amigos.' });
          if (current.status === 'pending') return callback?.({ error: current.requesterUid === uid ? 'Solicitação já enviada.' : 'Este jogador já enviou uma solicitação para você.' });
        }

        await ref.set({
          uidA: uid,
          uidB: targetUid,
          requesterUid: uid,
          status: 'pending',
          createdAt: new Date().toISOString()
        });

        const requester = await getPlayer(uid);
        notifyUser(io, targetUid, 'friendRequest', { requestId: id, player: publicPlayer(uid, requester) });
        await emitFriendList(socket);
        callback?.({ ok: true });
      } catch (error) {
        console.error('[social] addFriend:', error.message);
        callback?.({ error: 'Não foi possível enviar a solicitação.' });
      }
    });

    socket.on('respondFriend', async (payload, callback) => {
      if (!requireSocialAccess(socket, 'respondFriend', callback)) return;
      const uid = socket.user.uid;
      const requestId = typeof payload?.requestId === 'string' ? payload.requestId : '';
      const accept = payload?.accept === true;
      if (!requestId) return callback?.({ error: 'Solicitação inválida.' });

      try {
        const ref = db.collection('friendships').doc(requestId);
        const snap = await ref.get();
        if (!snap.exists) return callback?.({ error: 'Solicitação não encontrada.' });
        const data = snap.data();
        if (data.status !== 'pending' || (data.uidA !== uid && data.uidB !== uid) || data.requesterUid === uid) {
          return callback?.({ error: 'Solicitação inválida ou expirada.' });
        }

        if (accept) {
          await ref.update({ status: 'accepted', acceptedAt: new Date().toISOString() });
          notifyUser(io, data.requesterUid, 'friendAccepted', { uid });
        } else {
          await ref.delete();
        }

        await emitFriendList(socket);
        callback?.({ ok: true });
      } catch (error) {
        console.error('[social] respondFriend:', error.message);
        callback?.({ error: 'Não foi possível responder à solicitação.' });
      }
    });

    socket.on('removeFriend', async (payload, callback) => {
      if (!requireSocialAccess(socket, 'removeFriend', callback)) return;
      const uid = socket.user.uid;
      const targetUid = typeof payload?.uid === 'string' ? payload.uid : '';
      if (!targetUid || targetUid === uid) return callback?.({ error: 'Amigo inválido.' });
      try {
        const ref = db.collection('friendships').doc(pairId(uid, targetUid));
        const snap = await ref.get();
        if (snap.exists) {
          const data = snap.data();
          if (data.uidA !== uid && data.uidB !== uid) return callback?.({ error: 'Acesso negado.' });
          await ref.delete();
        }
        await emitFriendList(socket);
        notifyUser(io, targetUid, 'friendRemoved', { uid });
        callback?.({ ok: true });
      } catch (error) {
        console.error('[social] removeFriend:', error.message);
        callback?.({ error: 'Não foi possível remover o amigo.' });
      }
    });

    socket.on('disconnect', () => {
      if (presenceMarked && socket.user?.uid) markOffline(socket.user.uid);
      presenceMarked = false;
      socket.socialRateLimits?.clear();
    });
  });
}

module.exports = { attachSocialHandlers };
