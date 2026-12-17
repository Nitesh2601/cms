
"use client";

import { createContext, useContext } from "react";

export const SiteContext = createContext(null);

export function useSelectedSite() {
  const context = useContext(SiteContext);

  if (!context) {
    throw new Error(
      "useSelectedSite must be used inside SiteContext.Provider"
    );
  }

  return context;
}
