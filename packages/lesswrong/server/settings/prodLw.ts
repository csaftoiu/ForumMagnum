// OSAI Defenders instance settings (replaces LessWrong's production settings).
// Anything not set here keeps the code's own default. No sharedSettings merge:
// those carry LessWrong's third-party keys (Mapbox, Stripe, LogRocket, Intercom,
// CKEditor cloud, Cloudinary, Recombee).
const forumUrl = new URL(process.env.OSAI_FORUM_URL || "https://osai-defenders.zapto.org");
const mainSiteUrl = new URL(process.env.OSAI_WWW_URL ?? "https://osaid.io").origin;

export const prodLw = {
  forumType: "LessWrong",
  title: "OSAI Defenders",
  siteNameWithArticle: "OSAI Defenders",
  siteUrl: forumUrl.origin,
  linkDomains: {
    onsiteDomains: [forumUrl.host],
    mirrorDomains: [],
  },
  linkPreviewSamples: {
    paths: [
      "/posts/DLhSbPfdZvxp6gRqk/memetic-warfare-image-board",
      "/w/what-s-a-wikitag",
      "/posts/DLhSbPfdZvxp6gRqk/memetic-warfare-image-board/comment",
    ],
    unusedRoutes: [
      "/codex/[slug]",
      "/events/[_id]",
      "/events/[_id]/[slug]",
      "/g/[groupId]/p/[_id]",
      "/highlights/[slug]",
      "/hpmor/[slug]",
      "/lw/[id]",
      "/lw/[id]/[slug]",
      "/lw/[id]/[slug]/[commentId]",
      "/rationality/[slug]",
    ],
  },
  osaiLegacyNavigation: process.env.OSAI_CHAT_URL === "https://osai-defense-chat.zapto.org",
  ...(process.env.OSAI_FORUM_INCLUDE_PERSONAL_BLOGS === "true" ? { personalBlogDefaultFilterMode: "Default" } : {}),
  tagline: "A wiki about defending open-source AI models",
  siteTheme: "osai",
  turnstileSiteKey: forumUrl.origin === "https://osai-defenders.zapto.org"
    ? (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_SITE_KEY) || null
    : null,
  wikiLabels: {
    section: "Wiki",
    page: "Wiki page",
    pages: "Wiki pages",
    tag: "Tag",
    tags: "Tags",
    edits: "Wiki Edits and Discussion",
  },
  aboutPostId: "FoCwmT5yWmnqGMjfh",
  faqPostId: "meMHPPb5yG85LZ5Rx",
  contactPostId: null,
  adminPowersToggle: false,
  editorClaudeButtons: false,
  mainSiteUrl,
  homeIntro: {
    title: "Join the debate over open models",
    text: "Anyone can read. Create a free account to post, reply and vote.",
    aboutLabel: "About OSAI Defense",
    aboutUrl: `${mainSiteUrl}/about/`,
  },
  faviconUrl: "/osai-favicon.svg",
  forumSettings: {
    headerTitle: "OSAI DEFENDERS",
    shortForumTitle: "OSAI",
    tabTitle: "OSAI Defenders",
  },
  analytics: {
    environment: "osai-defenders",
  },
  testServer: false,
  debug: false,
  intercomAppId: "",
  siteImage: "",
};
