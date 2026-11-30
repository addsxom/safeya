"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Respecte la préférence système « réduire les animations » pour toutes les animations Motion. */
export function Providers({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
