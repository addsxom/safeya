import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/session";

const LABELS: Record<string, string> = {
  "login.success": "Connexion",
  "login.password_ok": "Mot de passe validé",
  "login.fail": "Échec de connexion",
  "login.lockout": "Compte verrouillé (trop d'échecs)",
  "login.locked": "Tentative sur compte verrouillé",
  "mfa.fail": "Code 2FA incorrect",
  "mfa.too_many_failures": "Trop de codes 2FA incorrects",
  "mfa.enabled": "Double authentification activée",
  "admin.create_cli": "Compte créé (ligne de commande)",
  "admin.reset_cli": "Compte réinitialisé (ligne de commande)",
  "product.create": "Produit créé",
  "product.update": "Produit modifié",
  "variant.create": "Couleur ajoutée à un produit",
  "variant.update": "Déclinaison modifiée",
  "stock.move": "Mouvement de stock",
  "finish.create": "Couleur créée",
  "finish.update": "Couleur modifiée",
  "settings.shipping": "Tarifs de livraison modifiés",
  "export.csv": "Export CSV",
  "login.unknown": "Tentative sur un e-mail inconnu",
  "mfa.lockout": "Compte verrouillé (trop de codes 2FA incorrects)",
  "order.preparing": "Commande en préparation",
  "order.shipped": "Commande expédiée",
  "order.returned": "Commande retournée",
  "order.cancel": "Commande annulée",
  "order.refund": "Remboursement",
  "influencer.create": "Influenceur ajouté",
  "influencer.toggle": "Influenceur activé/désactivé",
  "promo.create": "Code promo créé",
  "promo.toggle": "Code promo activé/désactivé",
  "campaign.create": "Campagne créée",
  "campaign.toggle": "Campagne activée/désactivée",
  "product.translate": "Traduction de produit",
  "finish.translate": "Traduction de couleur/collection",
  "site_text.update": "Texte du site modifié",
  "review.moderate": "Avis modéré",
  "review.reply": "Réponse à un avis",
};

export default async function AuditPage() {
  await requireAdmin({ owner: true });
  const rows = await db
    .select({ a: schema.auditLog, email: schema.adminUsers.email })
    .from(schema.auditLog)
    .leftJoin(schema.adminUsers, eq(schema.auditLog.adminId, schema.adminUsers.id))
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(200);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Journal</h1>
          <p className="muted">Les 200 dernières actions sensibles (connexions, modifications, exports).</p>
        </div>
      </header>
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Action</th>
              <th>Élément</th>
              <th>Compte</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ a, email }) => (
              <tr key={a.id} className={a.action.includes("fail") || a.action.includes("lock") ? "row-warn" : undefined}>
                <td>{a.createdAt.toLocaleString("fr-CH")}</td>
                <td>{LABELS[a.action] ?? a.action}</td>
                <td>{a.entity ? `${a.entity} ${a.entityId ?? ""}` : "—"}</td>
                <td>{email ?? "—"}</td>
                <td className="muted small">{a.ip ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
