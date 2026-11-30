/**
 * Choix du propriétaire : les animations sont affichées même si l'appareil
 * demande de les réduire (réglage « Effets d'animation » de Windows, etc.).
 *
 * Passer à `false` pour respecter à nouveau la préférence système.
 * La version allégée reste utilisée sur les appareils peu puissants ou sans WebGL.
 */
export const FORCE_ANIMATIONS = true;

export function prefersReducedMotion() {
  if (FORCE_ANIMATIONS || typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
