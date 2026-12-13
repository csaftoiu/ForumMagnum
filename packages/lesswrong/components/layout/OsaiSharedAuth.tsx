"use client";

import { createContext, useEffect, type ReactNode } from "react";
import type { ForumSharedAuthOrigins } from "@/lib/auth/osaiAccountLinks";
import { forumSessionDestination, osaiCookieValue, SHARED_OSAI_HINT } from "@/lib/auth/osaiForumSession";

export const OsaiSharedAuthContext = createContext<ForumSharedAuthOrigins | undefined>(undefined);

export function OsaiSharedAuth({ origins, chatOrigin, children }: {
  origins?: ForumSharedAuthOrigins;
  chatOrigin?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!origins || !chatOrigin) return;
    const hintOnLoad = osaiCookieValue(document.cookie, SHARED_OSAI_HINT);
    let statusRequest: AbortController | undefined;
    function refreshStatus() {
      const currentHint = osaiCookieValue(document.cookie, SHARED_OSAI_HINT);
      if (currentHint !== hintOnLoad) {
        window.location.reload();
        return;
      }
      if (!currentHint || statusRequest || !document.querySelector("[data-osai-member]")) return;
      statusRequest = new AbortController();
      void fetch(new URL("/sso/v2/session", chatOrigin), {
        credentials: "include",
        cache: "no-store",
        signal: statusRequest.signal,
      }).then(async (response) => {
        if (!response.ok) return;
        const result = await response.json() as { signed_in?: boolean };
        if (result.signed_in === false) {
          window.location.replace(forumSessionDestination(window.location.origin, "logout", window.location.href));
        }
      }).catch(() => {
        // A temporary provider outage does not override the local revocation feed.
      }).finally(() => { statusRequest = undefined; });
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) refreshStatus();
    }
    window.addEventListener("focus", refreshStatus);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      statusRequest?.abort();
      window.removeEventListener("focus", refreshStatus);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [origins, chatOrigin]);

  return <OsaiSharedAuthContext.Provider value={origins}>{children}</OsaiSharedAuthContext.Provider>;
}
