"use client";

import { createContext, useContext, useEffect, useEffectEvent, type ReactNode } from "react";
import type { ForumSharedAuthOrigins } from "@/lib/auth/osaiAccountLinks";
import { forumSessionDestination, osaiCookieValue, SHARED_OSAI_HINT, sharedOsaiHint } from "@/lib/auth/osaiForumSession";
import { useRefetchCurrentUser } from "../common/withUser";

export const OsaiSharedAuthContext = createContext<ForumSharedAuthOrigins | undefined>(undefined);

export function OsaiSharedAuth({ origins, children }: { origins?: ForumSharedAuthOrigins; children: ReactNode }) {
  return <OsaiSharedAuthContext.Provider value={origins}>{children}</OsaiSharedAuthContext.Provider>;
}

export function OsaiSharedSessionObserver({ serverHint }: { serverHint?: string }) {
  const chatOrigin = useContext(OsaiSharedAuthContext)?.mattermostOrigin;
  const refetchCurrentUser = useRefetchCurrentUser();
  const refreshLocalUser = useEffectEvent(() => refetchCurrentUser());

  useEffect(() => {
    if (!chatOrigin) return;
    let lastHint = serverHint;
    let pending: AbortController | undefined;

    async function checkSession(forceCheck = false) {
      const currentHint = sharedOsaiHint(osaiCookieValue(document.cookie, SHARED_OSAI_HINT));
      const changed = currentHint !== lastHint;
      lastHint = currentHint;
      if (currentHint && changed) {
        window.location.reload();
        return;
      }

      const signedIn = !!document.querySelector("[data-osai-member]");
      if (!signedIn || (!changed && !forceCheck)) return;
      if (changed) pending?.abort();
      else if (pending) return;
      const request = new AbortController();
      pending = request;

      try {
        if (currentHint) {
          const status = await fetch(new URL("/sso/v2/session", chatOrigin), {
            credentials: "include",
            cache: "no-store",
            signal: request.signal,
          });
          if (!status.ok) return;
          const result = await status.json() as { signed_in?: boolean };
          if (result.signed_in !== false) return;
        }
        // End the stored token and re-read the real forum user in the same document.
        // The Worker already refuses mismatched credentials for mutations and API reads.
        const logout = forumSessionDestination(window.location.origin, "logout", window.location.href);
        await fetch(logout, { redirect: "manual", cache: "no-store", signal: request.signal });
        await refreshLocalUser();
      } catch {
        // The provider may be temporarily unavailable. The durable revocation feed still applies.
      } finally {
        if (pending === request) pending = undefined;
      }
    }

    const onCookieChange = () => { void checkSession(); };
    const onFocus = () => { void checkSession(true); };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onFocus();
    };
    window.cookieStore?.addEventListener("change", onCookieChange);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    void checkSession();
    return () => {
      pending?.abort();
      window.cookieStore?.removeEventListener("change", onCookieChange);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [chatOrigin, serverHint]);

  return null;
}
