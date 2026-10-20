const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const { randomBytes, createHash, timingSafeEqual } = require("node:crypto");
admin.initializeApp();
const db = admin.firestore();
const resendKey = defineSecret("RESEND_API_KEY");
const sender = defineSecret("INVITE_FROM_EMAIL");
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

exports.sendSecureInvitation = onCall({ secrets: [resendKey, sender], enforceAppCheck: false }, async request => {
  const administrator = await requireAdmin(request);
  const { name, email, role, departmentId, processPermissions = [] } = request.data || {};
  const targetEmail = cleanEmail(email);
  if (!/^\S+@\S+\.\S+$/.test(targetEmail) || typeof name !== "string" || !name.trim() || name.length > 120)
    fail("invalid-argument", "Nome ou e-mail inválido.");
  if (!roles.includes(role) || !Array.isArray(processPermissions) || processPermissions.some(p => !permissions.includes(p)))
    fail("invalid-argument", "Perfil ou permissões inválidos.");
  const dep = await db.collection("flowtaskDepartments").doc(String(departmentId || "")).get();
  if (!dep.exists || !dep.data().active) fail("invalid-argument", "Departamento inválido.");
  const token = randomBytes(32).toString("base64url");
  const inviteRef = db.collection("flowtaskSecureInvitations").doc(sha(token));
  const baseUrl = process.env.FLOWTASK_PUBLIC_URL;
  if (!baseUrl || !/^https:\/\//.test(baseUrl)) fail("failed-precondition", "Configure FLOWTASK_PUBLIC_URL (HTTPS).");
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
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey.value()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: sender.value(), to: [targetEmail], subject: "Convite para acessar o FLOWTASK",
      text: `Você foi convidado para acessar o FLOWTASK. Abra o link em até 48 horas: ${link.toString()}\n\nSe não solicitou acesso, ignore esta mensagem.`
    })
  });
  if (!response.ok) {
    await inviteRef.delete();
    fail("unavailable", "Não foi possível enviar o e-mail. Verifique a configuração do serviço de envio.");
  }
  return { sent: true, expiresInHours: 48 };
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
