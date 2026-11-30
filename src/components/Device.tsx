import type { CSSProperties } from "react";
import { Heart } from "./icons";

/**
 * Rendu CSS de l'alarme SAFEYA (prototype). Sert de visuel provisoire tant
 * que les photos officielles ne sont pas disponibles, et de solution de repli
 * quand la 3D est désactivée.
 */
export function Device({
  body = "#F3EADF",
  accent = "#D4B17B",
  width = 120,
  floating = false,
  label = "SAFEYA",
}: {
  body?: string;
  accent?: string;
  width?: number;
  floating?: boolean;
  label?: string;
}) {
  const style = { "--body": body, "--accent": accent, "--w": `${width}px` } as CSSProperties;
  return (
    <div className={floating ? "float" : undefined} role="img" aria-label="Alarme SAFEYA (visuel provisoire)">
      <div className="device" style={style}>
        <span className="device-ring" />
        <span className="device-body" />
        <span className="device-heart">
          <Heart size={width * 0.18} strokeWidth={2} />
        </span>
        <span className="device-name">{label}</span>
        <span className="device-button" />
        <span className="device-grill" />
      </div>
    </div>
  );
}
