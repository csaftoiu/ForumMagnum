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
  searchParams: Promise<{ returnTo?: string }>
}) {
  const { returnTo } = await searchParams;
  redirect(osaiAccountHref("signin", forumLoginReturnTo(returnTo)));
}
