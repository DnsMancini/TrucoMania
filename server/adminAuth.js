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

      // Um registro explícito no Firestore é a fonte atual de autorização.
      // O custom claim é mantido como fallback para administradores legados
      // que ainda não possuem documento em users/{uid}.
      const isAdmin = hasRoleRecord ? role === 'admin' : decoded.admin === true;
      if (!isAdmin) {
        return res.status(403).json({ error: 'Acesso negado.' });
      }

      req.adminUser = {
        uid: decoded.uid,
        email: decoded.email || null,
        role: hasRoleRecord ? role : 'admin'
      };

      return next();
    } catch (error) {
      logger.error?.('[admin] Falha na autenticação:', error.message);
      return res.status(401).json({ error: 'Autenticação inválida.' });
    }
  };
}

module.exports = { createRequireAdmin };
