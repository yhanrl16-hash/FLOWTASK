const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { randomBytes, createHash, timingSafeEqual } = require("node:crypto");
admin.initializeApp();
const db = admin.firestore();
const sha = value => createHash("sha256").update(value).digest("hex");
const cleanEmail = value => String(value || "").trim().toLowerCase();
const permissions = ["create", "edit", "delete", "approve", "transfer", "view_financial"];
const roles = ["Administrador", "Gestor", "Responsável", "Aprovador", "Visualização"];
const expiresInMs = 48 * 60 * 60 * 1000;
const fail = (code, message) => { throw new HttpsError(code, message); };

async function requireAdmin(request) {
  if (!request.auth?.uid || request.auth.token.email_verified !== true) fail("unauthenticated", "Confirme seu e-mail.");
  const doc = await db.collection("flowtaskAccounts").doc(request.auth.uid).get();
  const profile = doc.data();
  if (!profile?.active || profile.role !== "Administrador" || cleanEmail(profile.email) !== cleanEmail(request.auth.token.email))
    fail("permission-denied", "Somente administradores ativos podem convidar usuários.");
  const department = await db.collection("flowtaskDepartments").doc(profile.departmentId).get();
  if (!department.data()?.active) fail("permission-denied", "Departamento inativo.");
  return profile;
}

exports.generateSecureInvitation = onCall(async request => {
  const administrator = await requireAdmin(request);
  const { name, email, role, departmentId, processPermissions = [] } = request.data || {};
  const targetEmail = cleanEmail(email);
  if (role === "Administrador") fail("permission-denied", "Convites administrativos exigem provisionamento supervisionado.");
  if (!/^\S+@\S+\.\S+$/.test(targetEmail) || typeof name !== "string" || !name.trim() || name.length > 120)
    fail("invalid-argument", "Nome ou e-mail inválido.");
  if (!roles.includes(role) || !Array.isArray(processPermissions) || processPermissions.some(p => !permissions.includes(p)))
    fail("invalid-argument", "Perfil ou permissões inválidos.");
  if (processPermissions.length !== new Set(processPermissions).size) fail("invalid-argument", "Permissões duplicadas.");
  const dep = await db.collection("flowtaskDepartments").doc(String(departmentId || "")).get();
  if (!dep.exists || !dep.data().active) fail("invalid-argument", "Departamento inválido.");
  const token = randomBytes(32).toString("base64url");
  const inviteRef = db.collection("flowtaskSecureInvitations").doc(sha(token));
  const baseUrl = "https://flowtask.yhanrl16.workers.dev/";
  const link = new URL(baseUrl);
  link.searchParams.set("invite", token);
  const now = Date.now();
  await inviteRef.create({
    email: targetEmail, name: name.trim(), role, departmentId, department: dep.data().name,
    processPermissions, createdBy: request.auth.uid, createdByName: administrator.name,
    createdAt: admin.firestore.Timestamp.fromMillis(now),
    expiresAt: admin.firestore.Timestamp.fromMillis(now + expiresInMs),
    status: "pending"
  });
  const message = `Olá, ${name.trim()}!\n\nVocê recebeu um convite para acessar o FLOWTASK.\n\nPerfil: ${role}\nDepartamento: ${dep.data().name}\n\nAcesse o link abaixo em até 48 horas:\n${link.toString()}\n\nEntre com o e-mail ${targetEmail} e confirme o endereço para ativar sua conta.\n\nSe não esperava este convite, ignore a mensagem.`;
  return { link: link.toString(), message, expiresInHours: 48 };

});

exports.redeemSecureInvitation = onCall(async request => {
  const user = request.auth;
  if (!user?.uid || user.token.email_verified !== true) fail("unauthenticated", "Entre com seu e-mail e confirme-o antes de ativar o convite.");
  const token = request.data?.token;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token))
    fail("invalid-argument", "Convite inválido.");
  const ref = db.collection("flowtaskSecureInvitations").doc(sha(token));
  const accountRef = db.collection("flowtaskAccounts").doc(user.uid);
  await db.runTransaction(async tx => {
    const [invite, existing] = await Promise.all([tx.get(ref), tx.get(accountRef)]);
    const data = invite.data();
    if (!data || data.status !== "pending" || data.expiresAt.toMillis() <= Date.now())
      fail("permission-denied", "Convite expirado, revogado ou já utilizado.");
    const actual = Buffer.from(cleanEmail(user.token.email));
    const expected = Buffer.from(data.email);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      fail("permission-denied", "Entre com o e-mail que recebeu o convite.");
    if (existing.exists) fail("already-exists", "Esta conta já está cadastrada.");
    const depRef = db.collection("flowtaskDepartments").doc(data.departmentId);
    const dep = await tx.get(depRef);
    if (!dep.data()?.active) fail("permission-denied", "Departamento desativado.");
    const now = new Date().toISOString();
    tx.create(accountRef, {
      id: user.uid, email: data.email, name: data.name, role: data.role,
      department: data.department, departmentId: data.departmentId,
      active: true, avatar: "", createdAt: now, updatedAt: now,
      canEditProcesses: data.processPermissions.includes("edit"),
      processPermissions: data.processPermissions
    });
    tx.update(ref, { status: "redeemed", redeemedAt: admin.firestore.FieldValue.serverTimestamp(), redeemedBy: user.uid });
  });
  return { activated: true };
});

exports.listSecureInvitations = onCall(async request => {
  await requireAdmin(request);
  const snapshot = await db.collection("flowtaskSecureInvitations").orderBy("createdAt", "desc").limit(100).get();
  return { invitations: snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id, name: data.name, email: data.email, role: data.role,
      department: data.department, status: data.status === "pending" && data.expiresAt.toMillis() <= Date.now() ? "expired" : data.status,
      createdByName: data.createdByName || "", createdAt: data.createdAt.toDate().toISOString(),
      expiresAt: data.expiresAt.toDate().toISOString()
    };
  }) };
});

exports.revokeSecureInvitation = onCall(async request => {
  await requireAdmin(request);
  const id = request.data?.id;
  if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id))
    fail("invalid-argument", "Identificador de convite inválido.");
  const ref = db.collection("flowtaskSecureInvitations").doc(id);
  await db.runTransaction(async tx => {
    const doc = await tx.get(ref);
    if (!doc.exists) fail("not-found", "Convite não encontrado.");
    if (doc.data().status !== "pending") fail("failed-precondition", "Convite não está pendente.");
    tx.update(ref, { status: "revoked", revokedAt: admin.firestore.FieldValue.serverTimestamp(), revokedBy: request.auth.uid });
  });
  return { revoked: true };
});


/**
 * Remove a managed FLOWTASK identity, pending request or invitation.
 * Firebase Authentication deletion is privileged and never performed in the browser.
 * Process records, audit history and policy-acceptance records are intentionally retained.
 */
exports.removeManagedAccess = onCall(async request => {
  await requireAdmin(request);
  const kind = request.data?.kind;
  const uid = String(request.data?.uid || "").trim();
  const suppliedEmail = cleanEmail(request.data?.email);
  if (!["account", "request", "invitation"].includes(kind))
    fail("invalid-argument", "Tipo de exclusão inválido.");
  if ((kind === "account" || kind === "request") && (!uid || uid.length > 128 || uid.includes("/")))
    fail("invalid-argument", "Identificador de usuário inválido.");
  if (kind === "invitation" && !/^\S+@\S+\.\S+$/.test(suppliedEmail))
    fail("invalid-argument", "E-mail do convite inválido.");

  const accountRef = uid ? db.collection("flowtaskAccounts").doc(uid) : null;
  const requestRef = uid ? db.collection("flowtaskAccessRequests").doc(uid) : null;
  const [accountDoc, requestDoc] = await Promise.all([
    accountRef ? accountRef.get() : Promise.resolve(null),
    requestRef ? requestRef.get() : Promise.resolve(null)
  ]);

  if (kind === "account" && !accountDoc?.exists)
    fail("not-found", "O usuário não existe no cadastro FLOWTASK.");
  if (kind === "request" && (!requestDoc?.exists || requestDoc.data().status !== "pending"))
    fail("not-found", "Solicitação pendente não encontrada.");

  const email = kind === "account" ? cleanEmail(accountDoc.data().email)
    : kind === "request" ? cleanEmail(requestDoc.data().email)
    : suppliedEmail;
  if (!/^\S+@\S+\.\S+$/.test(email))
    fail("failed-precondition", "E-mail do registro inválido.");
  if (suppliedEmail && email !== suppliedEmail)
    fail("failed-precondition", "O registro mudou; atualize a lista.");
  if (email === "yhanrl16@gmail.com" || uid === request.auth.uid ||
      email === cleanEmail(request.auth.token.email))
    fail("permission-denied", "O administrador principal e a própria conta não podem ser excluídos.");

  const inviteRef = db.collection("flowtaskInvitations").doc(email);
  const inviteDoc = await inviteRef.get();
  const [matchingAccounts, matchingRequests, matchingSecureInvites] = await Promise.all([
    db.collection("flowtaskAccounts").where("email", "==", email).limit(50).get(),
    db.collection("flowtaskAccessRequests").where("email", "==", email).limit(100).get(),
    db.collection("flowtaskSecureInvitations").where("email", "==", email).limit(100).get()
  ]);
  if (matchingAccounts.size === 50 || matchingRequests.size === 100 || matchingSecureInvites.size === 100)
    fail("resource-exhausted", "Muitos registros relacionados. Solicite revisão administrativa.");

  // A mere invitation must never remove an existing account as a side effect.
  if (kind !== "account" && !matchingAccounts.empty)
    fail("failed-precondition", "Já existe um usuário com este e-mail. Exclua-o na lista de usuários.");
  if (kind === "invitation" && !inviteDoc.exists && matchingSecureInvites.empty)
    fail("not-found", "Convite não encontrado.");
  if (matchingAccounts.docs.some(d => d.id === request.auth.uid || cleanEmail(d.data().email) === "yhanrl16@gmail.com"))
    fail("permission-denied", "Conta protegida.");

  const batch = db.batch();
  if (kind === "account") matchingAccounts.docs.forEach(d => batch.delete(d.ref));
  if (kind === "account" && accountDoc && !matchingAccounts.docs.some(d => d.id === accountDoc.id)) batch.delete(accountDoc.ref);
  if (inviteDoc.exists) batch.delete(inviteRef);
  // Removing a member also clears their old access applications; removing a request
  // does not silently remove any previously approved or rejected historical request.
  if (kind === "account" || kind === "request")
    matchingRequests.docs.filter(d => kind === "account" || d.id === uid).forEach(d => batch.delete(d.ref));
  matchingSecureInvites.docs.forEach(d => batch.delete(d.ref));
  batch.set(db.collection("flowtaskAccessRemovalAudit").doc(), {
    actorUid: request.auth.uid, targetUid: uid || null, targetEmail: email,
    kind, accountCount: kind === "account" ? matchingAccounts.size : 0,
    requestCount: kind === "account" ? matchingRequests.size : kind === "request" ? 1 : 0,
    invitationCount: (inviteDoc.exists ? 1 : 0) + matchingSecureInvites.size,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  await batch.commit();

  // A pending invitation has no Firebase Authentication identity to delete.
  // Existing identity deletion is only attempted for explicit account/request removal.
  if (kind === "account" || kind === "request") {
    const identityUids = kind === "account"
      ? [...new Set([uid, ...matchingAccounts.docs.map(d => d.id)])]
      : [uid];
    for (const identityUid of identityUids) {
      try {
        await admin.auth().deleteUser(identityUid);
      } catch (error) {
        if (error?.code !== "auth/user-not-found")
          fail("internal", "O acesso FLOWTASK foi removido, mas a identidade Firebase Authentication não foi excluída. Verifique o Authentication no console Firebase.");
      }
    }
  }
  return { deleted: true, kind, email, firebaseIdentityRemoved: kind !== "invitation" };
});
