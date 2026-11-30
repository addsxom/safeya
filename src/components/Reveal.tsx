"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Apparition douce au défilement. Avec « animations réduites », MotionConfig
 * (voir Providers) supprime les déplacements et ne garde qu'un fondu.
 */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
