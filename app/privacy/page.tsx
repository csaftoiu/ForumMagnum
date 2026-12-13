import { getForumTypeForPage } from "@/server/utils/pageUtil";
import React from "react";
import { notFound } from "next/navigation";
import PostsSingleRoute from '@/components/posts/PostsSingleRoute';
import RouteRoot from "@/components/layout/RouteRoot";
import { privacyPostIdSetting, siteThemeSetting } from "@/lib/instanceSettings";
import MirrorInfoPage from "@/components/osai/MirrorInfoPage";
import { noIndexMetadata } from "@/server/pageMetadata/sharedMetadata";
import { assertRouteAttributes } from "@/lib/routeChecks/assertRouteAttributes";

assertRouteAttributes("/privacy", {
  whiteBackground: true,
  hasLinkPreview: false,
  hasPingbacks: false,
  hasLeftNavigationColumn: false,
  hasMarkdownVersion: false,
});

export async function generateMetadata() {
  const forumType = await getForumTypeForPage();
  return siteThemeSetting.get(forumType) === "osai" && !privacyPostIdSetting.get(forumType)
    ? noIndexMetadata
    : {};
}

export default async function Page() {
  const forumType = await getForumTypeForPage();
  const postId = privacyPostIdSetting.get(forumType);
  if (!postId) {
    if (siteThemeSetting.get(forumType) === "osai") return <MirrorInfoPage page="privacy" />;
    notFound();
  }
  return <RouteRoot delayedStatusCode>
    <PostsSingleRoute _id={postId} />
  </RouteRoot>;
}
