import "@/components/momentjs";

import React, { Suspense } from "react";
import ClientAppGenerator from "@/components/layout/ClientAppGenerator";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { OsaiSharedAuth } from "@/components/layout/OsaiSharedAuth";
import { OsaiSiteStrip } from "@/components/layout/OsaiSiteStrip";
import { forumSessionDestination, FORUM_OSAI_DOCUMENT, SHARED_OSAI_HINT, sharedOsaiHint } from "@/lib/auth/osaiForumSession";
import ClientIDAssigner from "@/components/analytics/ClientIDAssigner";
import { TIMEZONE_COOKIE } from "@/lib/cookies/cookies";
import { globalExternalStylesheets, osaiFontStylesheet } from "@/themes/globalStyles/externalStyles";
import { SharedScripts } from "@/components/next/SharedScripts";
import { getDefaultMetadata } from "@/server/pageMetadata/sharedMetadata";
import type { Metadata } from "next";
import { BodyWithBackgroundColor } from "@/components/layout/PageBackgroundWrapper";
import PageBackgroundColorSwitcher from "@/components/layout/PageBackgroundColorSwitcher";
import { getForumTypeForPage } from "@/server/utils/pageUtil";
import { faviconUrlSetting, isElasticEnabled, osaiLegacyNavigationSetting } from "@/lib/instanceSettings";

export async function generateMetadata(): Promise<Metadata> {
  return getDefaultMetadata();
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fontCss = process.env.OSAI_FORUM_FONT_CSS;
  return (
    <html>
      <head>
        {/* Keep the JSS markers outside Suspense so streamed styles inserted
            between them are preserved during hydration. */}
        {globalExternalStylesheets.map(stylesheet => stylesheet === osaiFontStylesheet && fontCss
          ? <style key={stylesheet} dangerouslySetInnerHTML={{ __html: fontCss }} />
          : <link key={stylesheet} rel="stylesheet" type="text/css" href={stylesheet} />
        )}
        <SharedScripts/>
        <Suspense>
          <ForumFavicon/>
        </Suspense>
      </head>
      <BodyWithBackgroundColor>
        <ClientIDAssigner/>
        <Suspense>
          <PageBackgroundColorSwitcher/>
        </Suspense>
        {/* Everything outside this boundary is the static shell: it's
            prerendered once at build time and sent to every visitor before
            the server has looked at the request, so the same bytes go to
            LessWrong and the Alignment Forum. Nothing out there can depend
            on forum type (or anything else about the request) unless an
            inline script works it out again in the browser. If something
            outside the boundary reads request data, the shell silently
            becomes empty, and the only sign is that `next build` lists
            routes as ƒ (Dynamic) that it used to list as ◐ (Partial
            Prerender). */}
        <Suspense fallback={<ForumSiteStripFallback />}>
          <ClientAppGeneratorWithRequestId>
            {children}
          </ClientAppGeneratorWithRequestId>
        </Suspense>
      </BodyWithBackgroundColor>
    </html>
  );
}

function ForumSiteStripFallback() {
  // The image builder supplies these same public origins to the static shell.
  // Account state stays empty until the request-specific app is ready.
  const { OSAI_SSO_V3, OSAI_WWW_URL, OSAI_CHAT_URL, OSAI_ROCKET_URL } = process.env;
  if (OSAI_SSO_V3 !== "true" || !OSAI_WWW_URL || !OSAI_CHAT_URL || !OSAI_ROCKET_URL) return null;
  return <OsaiSiteStrip website={OSAI_WWW_URL} mattermost={OSAI_CHAT_URL} rocket={OSAI_ROCKET_URL} />;
}

async function ForumFavicon() {
  const forumType = await getForumTypeForPage();
  return <link rel="icon" href={faviconUrlSetting.get(forumType)}/>;
}

const ClientAppGeneratorWithRequestId = async ({ children }: {
  children: React.ReactNode,
}) => {
  const { getRequestIdForServerComponentOrGenerateMetadata } = await import("@/server/rendering/requestId");
  const requestId = await getRequestIdForServerComponentOrGenerateMetadata();
  const [forumType, cookieStore] = await Promise.all([getForumTypeForPage(), cookies()]);
  // Passed down explicitly so that the client hydrates with the timezone this
  // render used, even if the browser's own cookie differs from what the server
  // received (as it does for pages served from the CDN cache).
  const ssrTimezone = cookieStore.get(TIMEZONE_COOKIE)?.value ?? null;

  // The head bootstrap is prerendered at build time. Send this runtime
  // settings before the app so client and server show the same controls.
  const legacyNavigation = osaiLegacyNavigationSetting.get("LessWrong");
  const sharedAuth = process.env.OSAI_SSO_V3 === "true" && process.env.OSAI_AUTH_URL && process.env.OSAI_FORUM_URL
    ? {
      authOrigin: new URL(process.env.OSAI_AUTH_URL).origin,
      forumOrigin: new URL(process.env.OSAI_FORUM_URL).origin,
      websiteOrigin: process.env.OSAI_WWW_URL ? new URL(process.env.OSAI_WWW_URL).origin : undefined,
      mattermostOrigin: process.env.OSAI_CHAT_URL ? new URL(process.env.OSAI_CHAT_URL).origin : undefined,
      rocketOrigin: process.env.OSAI_ROCKET_URL ? new URL(process.env.OSAI_ROCKET_URL).origin : undefined,
    }
    : undefined;
  if (sharedAuth) {
    const path = (await headers()).get(FORUM_OSAI_DOCUMENT);
    const token = cookieStore.get("loginToken")?.value;
    if (path?.startsWith("/") && !path.startsWith("//") && token) {
      const { getUser } = await import("@/server/vulcan-lib/apollo-server/getUserFromReq");
      if (!await getUser(token)) {
        const original = new URL(path, sharedAuth.forumOrigin);
        if (original.origin === sharedAuth.forumOrigin) {
          redirect(forumSessionDestination(sharedAuth.forumOrigin, "login", original.href));
        }
      }
    }
  }
  const forumSessionHint = sharedAuth ? sharedOsaiHint(cookieStore.get(SHARED_OSAI_HINT)?.value) : undefined;
  const elasticSearchEnabled = isElasticEnabled();
  return <>
    <script dangerouslySetInnerHTML={{__html: `
      window.publicInstanceSettings.LessWrong.osaiLegacyNavigation = ${legacyNavigation};
      window.publicInstanceSettings.LessWrong.elasticSearchEnabled = ${elasticSearchEnabled};
    `}}/>
    <OsaiSharedAuth origins={sharedAuth}>
      <ClientAppGenerator abTestGroupsUsed={{}} requestId={requestId} forumType={forumType}
        ssrTimezone={ssrTimezone} forumSessionHint={forumSessionHint}>
        {children}
      </ClientAppGenerator>
    </OsaiSharedAuth>
  </>;
}
