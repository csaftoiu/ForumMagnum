import React from "react";
import CoreSequences from '@/components/sequences/CoreSequences';
import { getDefaultMetadata, getPageTitleFields } from "@/server/pageMetadata/sharedMetadata";
import type { Metadata } from "next";
import merge from "lodash/merge";
import RouteRoot from "@/components/layout/RouteRoot";
import LessWrongOnlyLayout from "@/components/layout/LessWrongOnlyLayout";
import { assertRouteAttributes } from "@/lib/routeChecks/assertRouteAttributes";

export async function generateMetadata(): Promise<Metadata> {
  return merge({}, await getDefaultMetadata(), await getPageTitleFields('Rationality: A-Z'));
}

assertRouteAttributes("/sequences", {
  whiteBackground: false,
  hasLinkPreview: false,
  hasPingbacks: false,
  hasLeftNavigationColumn: false,
  hasMarkdownVersion: false,
});

// /sequences itself is LessWrong's Rationality: A-Z; /sequences/[_id] is any
// user's sequence, so only this page is LessWrong-only.
export default function Page() {
  return <LessWrongOnlyLayout>
    <RouteRoot>
      <CoreSequences />
    </RouteRoot>
  </LessWrongOnlyLayout>
}
