import { cookies } from "next/headers";

export const FLASH_COOKIE = "safeya_admin_flash";

/**
 * Message de confirmation ou d'erreur après une action. Le texte d'erreur ne
 * passe jamais par l'adresse (un lien piégé ne peut pas afficher un faux
 * message) : il est rangé par le serveur dans un cookie de courte durée.
 */
export async function Flash({ ok, erreur }: { ok?: string; erreur?: string }) {
  if (erreur) {
    const raw = (await cookies()).get(FLASH_COOKIE)?.value;
    let message = "L'action n'a pas pu être effectuée.";
    if (raw) {
      try {
        message = decodeURIComponent(raw).slice(0, 200);
      } catch {
        /* cookie illisible : message générique */
      }
    }
    return (
      <p className="flash flash--error" role="alert">
        {message}
      </p>
    );
  }
  if (ok) {
    return (
      <p className="flash flash--ok" role="status">
        Modifications enregistrées.
      </p>
    );
  }
  return null;
}

export type FlashParams = Promise<{ ok?: string; erreur?: string; refus?: string }>;
