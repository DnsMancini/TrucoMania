function createRequireAdmin({ auth, db, logger = console, collectionName = 'users' }) {
  if (!auth || typeof auth.verifyIdToken !== 'function') {
    throw new TypeError('Firebase Auth inválido para proteção administrativa.');
  }
  if (!db || typeof db.collection !== 'function') {
    throw new TypeError('Firestore inválido para proteção administrativa.');
  }

  return async function requireAdmin(req, res, next) {
    try {
      const header = typeof req.headers?.authorization === 'string'
        ? req.headers.authorization
        : '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

      if (!token) {
        return res.status(401).json({ error: 'Token ausente.' });
      }

      // checkRevoked=true rejeita tokens revogados e contas desativadas.
      const decoded = await auth.verifyIdToken(token, true);
      if (!decoded?.uid) {
        return res.status(401).json({ error: 'Autenticação inválida.' });
      }

      const [userDoc, playerDoc] = await Promise.all([
        db.collection(collectionName).doc(decoded.uid).get(),
        db.collection('players').doc(decoded.uid).get()
      ]);
      if (playerDoc.exists && playerDoc.data()?.banned === true) {
        return res.status(403).json({ error: 'Conta banida.' });
      }

      const hasRoleRecord = userDoc.exists;
      const role = hasRoleRecord ? userDoc.data()?.role : null;
      // Lista explícita de UIDs administradores, configurada somente no ambiente
      // do servidor. Nunca usar nickname, e-mail ou parâmetro enviado pelo cliente.
      const allowlistedAdminUids = new Set(
        (process.env.TRUCOMANIA_ADMIN_UIDS || '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean)
      );
      const isAllowlistedAdmin = allowlistedAdminUids.has(decoded.uid);

      // O allowlist de servidor é uma concessão explícita de emergência.
      // Fora dele, o papel Firestore prevalece e o custom claim serve apenas
      // como compatibilidade para contas legadas sem documento de papel.
      const isAdmin = isAllowlistedAdmin || (hasRoleRecord ? role === 'admin' : decoded.admin === true);
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado.' });
      }

      req.adminUser = {
        uid: decoded.uid,
        email: decoded.email || null,
        role: 'admin'
      };

      return next();
    } catch (error) {
      logger.error?.('[admin] Falha na autenticação:', error.message);
      return res.status(401).json({ error: 'Autenticação inválida.' });
    }
  };
}

module.exports = { createRequireAdmin };
