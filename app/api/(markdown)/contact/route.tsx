import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { contactPostIdSetting } from "@/lib/instanceSettings";
import { NextRequest } from "next/server";
import { renderPostMarkdownByIdOrSlug } from "../post/postMarkdownUtils";

export async function GET(req: NextRequest) {
  const forumType = getForumTypeForRequest(req);
  const postId = contactPostIdSetting.get(forumType);
  if (!postId) return new Response(null, { status: 404 });
  return await renderPostMarkdownByIdOrSlug(req, postId);
}
