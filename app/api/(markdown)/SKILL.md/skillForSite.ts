import { lessWrongCommunityContentSetting, siteNameWithArticleSetting, type ForumTypeString } from "@/lib/instanceSettings";
import { getSiteUrl } from "@/lib/vulcan-lib/utils";

/**
 * The agent documentation is written for LessWrong: its name, its domain in
 * example requests and allowlist instructions, and its LLM-writing policy.
 * On another site an agent following it would send users' post edit keys to
 * lesswrong.com, so rewrite those parts for this site.
 */
export function adaptSkillMarkdownToSite(markdown: string, forumType: ForumTypeString): string {
  if (lessWrongCommunityContentSetting.get(forumType)) return markdown;

  const siteUrl = getSiteUrl(forumType).replace(/\/$/, "");
  const host = new URL(siteUrl).host;
  const siteName = siteNameWithArticleSetting.get(forumType);
  const skillName = siteName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const title = `${siteName}: discussion forum`;

  return markdown
    .replace(/^name: lesswrong$/m, `name: ${skillName}`)
    // LessWrong's LLM-writing policy is a LessWrong post.
    .replace(/,?\s*and users using it should be reminded of LessWrong's policy on LLM writing, found\s+at \S+ \[if providing a link to\s+the user, use \S+\s+instead\]\./, ".")
    .replace(/^LessWrong: A site dedicated to improving the art of rationality\n=+$/m, `${title}\n${"=".repeat(title.length)}`)
    .replaceAll("https://www.lesswrong.com", siteUrl)
    .replaceAll("www.lesswrong.com", host)
    .replaceAll("(LessWrong's green)", "")
    .replaceAll("LessWrong", siteName);
}
