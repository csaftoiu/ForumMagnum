// OSAI Defenders instance settings (replaces LessWrong's production settings).
// Anything not set here keeps the code's own default. No sharedSettings merge:
// those carry LessWrong's third-party keys (Mapbox, Stripe, LogRocket, Intercom,
// CKEditor cloud, Cloudinary, Recombee).
const forumUrl = process.env.OSAI_FORUM_URL;

export const prodLw = {
  forumType: "LessWrong",
  title: "OSAI Defenders",
  siteNameWithArticle: "OSAI Defenders",
  siteUrl: forumUrl ? new URL(forumUrl).origin : "https://osai-defenders.zapto.org",
  osaiLegacyNavigation: process.env.OSAI_CHAT_URL === "https://osai-defense-chat.zapto.org",
  ...(process.env.OSAI_FORUM_INCLUDE_PERSONAL_BLOGS === "true" ? { personalBlogDefaultFilterMode: "Default" } : {}),
  tagline: "A wiki about defending open-source AI models",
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
