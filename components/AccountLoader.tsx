"use client";

import { useEffect } from "react";
import { loadAccount } from "@/lib/account/client";

/** При первом входе тихо создаёт гостевой аккаунт. */
export function AccountLoader() {
  useEffect(() => {
    void loadAccount();
  }, []);
  return null;
}
