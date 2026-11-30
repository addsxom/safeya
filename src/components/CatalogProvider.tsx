"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { catalogApi, type Catalog, type CatalogApi } from "@/lib/catalog";

const Ctx = createContext<CatalogApi | null>(null);

/** Transmet au navigateur le catalogue chargé depuis la base par le serveur. */
export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const api = useMemo(() => catalogApi(catalog), [catalog]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCatalog doit être utilisé dans CatalogProvider");
  return c;
}
