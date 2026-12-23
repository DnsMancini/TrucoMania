#!/usr/bin/env node
/**
 * Manutenção controlada de permissões administrativas.
 *
 * Uso:
 *   node scripts/admin-access-maintenance.js audit
 *   node scripts/admin-access-maintenance.js migrate-legacy --apply
 *   node scripts/admin-access-maintenance.js revoke <UID> --apply
 *
 * Sem --apply, migrate-legacy e revoke executam somente simulação.
 * Requer credenciais Firebase Admin confiáveis no ambiente de execução.
 */
const { auth, db, FieldValue } = require('../server/firebaseAdmin');

const [mode = 'audit', uid] = process.argv.slice(2);
const apply = process.argv.includes('--apply');

function log(message, data = {}) {
  console.log(JSON.stringify({ message, ...data }));
}

async function listAllAuthUsers() {
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function audit() {
  const users = await listAllAuthUsers();
  const report = [];
  for (const user of users) {
    const snap = await db.collection('users').doc(user.uid).get();
    const role = snap.exists ? snap.data()?.role ?? null : null;
    if (user.customClaims?.admin === true || role === 'admin') {
      report.push({
        uid: user.uid,
        email: user.email || null,
        customClaimAdmin: user.customClaims?.admin === true,
        firestoreRole: role,
        status: role === 'admin' ? 'role_confirmed' : (!snap.exists ? 'legacy_claim_without_role' : 'role_conflict')
      });
    }
  }
  log('admin_access_audit', { count: report.length, accounts: report });
}

async function migrateLegacy() {
  const users = await listAllAuthUsers();
  let migrated = 0;
  let alreadyMigrated = 0;
  let conflicts = 0;
  for (const user of users) {
    if (user.customClaims?.admin !== true) continue;
    const ref = db.collection('users').doc(user.uid);
    const snap = await ref.get();
    if (snap.exists) {
      if (snap.data()?.role === 'admin') alreadyMigrated += 1;
      else {
        conflicts += 1;
        log('legacy_admin_role_conflict_skipped', { uid: user.uid, firestoreRole: snap.data()?.role ?? null });
      }
      continue;
    }
    log(apply ? 'migrating_legacy_admin' : 'would_migrate_legacy_admin', { uid: user.uid });
    if (!apply) continue;
    await ref.create({
      role: 'admin',
      roleSource: 'migrated_custom_claim',
      roleMigratedAt: FieldValue.serverTimestamp()
    });
    const claims = { ...(user.customClaims || {}) };
    delete claims.admin;
    await auth.setCustomUserClaims(user.uid, claims);
    await auth.revokeRefreshTokens(user.uid);
    migrated += 1;
  }
  log('legacy_admin_migration_summary', {
    apply, migrated, alreadyMigrated, conflicts,
    note: 'Contas com papel explícito diferente de admin nunca são promovidas automaticamente.'
  });
}

async function revoke(uidToRevoke) {
  if (!uidToRevoke || uidToRevoke.length > 128) {
    throw new Error('Informe um UID válido: revoke <UID> [--apply].');
  }
  const user = await auth.getUser(uidToRevoke);
  const ref = db.collection('users').doc(uidToRevoke);
  const snap = await ref.get();
  const role = snap.exists ? snap.data()?.role ?? null : null;
  const hasLegacyClaim = user.customClaims?.admin === true;
  if (role !== 'admin' && !hasLegacyClaim) {
    log('account_has_no_admin_permission', { uid: uidToRevoke, firestoreRole: role, customClaimAdmin: hasLegacyClaim });
    return;
  }
  log(apply ? 'revoking_admin_access' : 'would_revoke_admin_access', {
    uid: uidToRevoke, firestoreRole: role, customClaimAdmin: hasLegacyClaim
  });
  if (!apply) return;

  // Primeiro bloqueia novas autorizações no middleware, depois limpa o claim e revoga sessões.
  await ref.set({ role: 'user', roleUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
  const claims = { ...(user.customClaims || {}) };
  delete claims.admin;
  await auth.setCustomUserClaims(uidToRevoke, claims);
  await auth.revokeRefreshTokens(uidToRevoke);
  log('admin_access_revoked', { uid: uidToRevoke });
}

(async () => {
  try {
    if (mode === 'audit') await audit();
    else if (mode === 'migrate-legacy') await migrateLegacy();
    else if (mode === 'revoke') await revoke(uid);
    else throw new Error('Modo inválido. Use audit, migrate-legacy ou revoke.');
  } catch (error) {
    console.error('[admin-access-maintenance] erro:', error.message);
    process.exitCode = 1;
  }
})();
