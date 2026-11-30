"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

/**
 * Effet relief : le produit flotte au-dessus de son ombre et s'incline vers le
 * pointeur (perspective + profondeur). `global` suit le pointeur sur toute la
 * fenêtre (hero), sinon seulement au survol de la zone.
 */
export function Levitate({
  children,
  max = 16,
  global = false,
  float = true,
}: {
  children: ReactNode;
  max?: number;
  global?: boolean;
  float?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 120, damping: 16 });
  const sy = useSpring(py, { stiffness: 120, damping: 16 });
  const rotateY = useTransform(sx, [-1, 1], [-max, max]);
  const rotateX = useTransform(sy, [-1, 1], [max * 0.7, -max * 0.7]);
  const shadowX = useTransform(sx, [-1, 1], [18, -18]);

  useEffect(() => {
    if (!global) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px.set((e.clientX / window.innerWidth) * 2 - 1);
      py.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [global, px, py]);

  const local = global
    ? {}
    : {
        onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
          if (e.pointerType === "touch") return;
          const r = ref.current!.getBoundingClientRect();
          px.set(((e.clientX - r.left) / r.width) * 2 - 1);
          py.set(((e.clientY - r.top) / r.height) * 2 - 1);
        },
        onPointerLeave: () => {
          px.set(0);
          py.set(0);
        },
      };

  return (
    <div ref={ref} className="lev" {...local}>
      <div className={float ? "lev-float" : undefined}>
        <motion.div className="lev-tilt" style={{ rotateX, rotateY }}>
          {children}
        </motion.div>
      </div>
      <motion.span className={`lev-shadow${float ? " lev-shadow--float" : ""}`} style={{ x: shadowX }} aria-hidden />
    </div>
  );
}
