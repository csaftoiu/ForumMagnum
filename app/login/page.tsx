import React from "react";
import ZaptoLoginForm from "@/components/osai/ZaptoLoginForm";
import RouteRoot from "@/components/layout/RouteRoot";
import { getForumTypeForPage } from "@/server/utils/pageUtil";
import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { redirect } from "next/navigation";
import { forumLoginReturnTo, osaiAccountHref } from "@/lib/auth/osaiAccountLinks";
import { getDefaultMetadata, getPageTitleFields } from "@/server/pageMetadata/sharedMetadata";
import type { Metadata } from "next";
import merge from "lodash/merge";
import { assertRouteAttributes } from "@/lib/routeChecks/assertRouteAttributes";

export async function generateMetadata(): Promise<Metadata> {
  return merge({}, await getDefaultMetadata(), await getPageTitleFields('Login'));
}

assertRouteAttributes("/login", {
  whiteBackground: true,
  hasLinkPreview: false,
  hasPingbacks: false,
  hasLeftNavigationColumn: false,
  hasMarkdownVersion: false,
});

export default async function Page({ searchParams }: {
  searchParams: Promise<{ returnTo?: string, signup?: string }>
}) {
  const { returnTo, signup } = await searchParams;
  const forumType = await getForumTypeForPage();
  if (zaptoNativeAuthEnabled(forumType)) {
    return <RouteRoot>
      <ZaptoLoginForm returnTo={forumLoginReturnTo(returnTo)} signup={signup === "true" || signup === "1"} />
    </RouteRoot>;
  }
  redirect(osaiAccountHref("signin", forumLoginReturnTo(returnTo)));
}
