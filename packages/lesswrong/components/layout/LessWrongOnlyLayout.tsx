import React from "react";
import Error404 from "@/components/common/Error404";
import RouteRoot from "@/components/layout/RouteRoot";
import { lessWrongCommunityContentSetting } from "@/lib/instanceSettings";
import { getForumTypeForPage } from "@/server/utils/pageUtil";

/**
 * Layout for routes that only make sense on LessWrong itself (its sequences,
 * Annual Review, meetups, Petrov Day, donations). With
 * lessWrongCommunityContent off they answer 404 instead.
 *
 * Renders the not-found UI rather than calling notFound(), as
 * app/[...not-found] does: Error404 emits the StatusCodeSetter marker that
 * the middleware turns into a real 404 status.
 */
export default async function LessWrongOnlyLayout({ children }: { children: React.ReactNode }) {
  const forumType = await getForumTypeForPage();
  if (!lessWrongCommunityContentSetting.get(forumType)) {
    return <RouteRoot delayedStatusCode>
      <Error404/>
    </RouteRoot>;
  }
  return <>{children}</>;
}
