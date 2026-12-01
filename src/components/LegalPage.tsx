import Link from "next/link";
import type { ReactNode } from "react";

/** Mention à compléter par SAFEYA (affichée en surbrillance tant qu'elle n'est pas remplacée) */
export function Todo({ children }: { children: ReactNode }) {
  return <mark className="todo">[À compléter : {children}]</mark>;
}

/**
 * Gabarit des pages légales. Les textes sont des MODÈLES : ils doivent être
 * relus et validés par un juriste avant l'ouverture des ventes.
 */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="legal">
      <div className="container legal-inner">
        <nav className="breadcrumb" aria-label="Fil d'Ariane">
          <Link href="/">Accueil</Link> <span aria-hidden>/</span> <span aria-current="page">{title}</span>
        </nav>
        <h1 className="display">{title}</h1>
        <p className="muted small">Dernière mise à jour : {updated}</p>
        <p className="legal-warning" role="note">
          Modèle de travail : ce texte doit être complété et validé par un juriste avant l&apos;ouverture des ventes.
        </p>
        <div className="legal-body">{children}</div>
      </div>
    </main>
  );
}
