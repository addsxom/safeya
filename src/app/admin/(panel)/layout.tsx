import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/admin/session";
import { logout } from "../auth-actions";

export const dynamic = "force-dynamic";

const nav = [
  { href: "/admin", label: "Tableau de bord" },
  { href: "/admin/commandes", label: "Commandes" },
  { href: "/admin/clients", label: "Clients", owner: true },
  { href: "/admin/produits", label: "Produits" },
  { href: "/admin/stock", label: "Stock" },
  { href: "/admin/avis", label: "Avis clients" },
  { href: "/admin/promos", label: "Codes promo", owner: true },
  { href: "/admin/campagnes", label: "Campagnes QR", owner: true },
  { href: "/admin/newsletter", label: "Newsletter", owner: true },
  { href: "/admin/couleurs", label: "Couleurs", owner: true },
  { href: "/admin/textes", label: "Textes du site", owner: true },
  { href: "/admin/livraison", label: "Livraison", owner: true },
  { href: "/admin/emails", label: "E-mails", owner: true },
  { href: "/admin/journal", label: "Journal", owner: true },
];

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { admin } = await requireAdmin();
  return (
    <div className="panel">
      <aside className="side">
        <Link href="/admin" className="side-logo">
          SAFEYA <span>admin</span>
        </Link>
        <nav aria-label="Administration">
          {nav
            .filter((n) => !n.owner || admin.role === "owner")
            .map((n) => (
              <Link key={n.href} href={n.href}>
                {n.label}
              </Link>
            ))}
        </nav>
        <div className="side-foot">
          <span title={admin.email}>{admin.email}</span>
          <a href="/" target="_blank" rel="noreferrer">
            Voir la boutique ↗
          </a>
          <form action={logout}>
            <button type="submit" className="a-link">
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>
      <main className="panel-main">{children}</main>
    </div>
  );
}
