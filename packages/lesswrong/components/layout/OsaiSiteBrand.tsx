import { osaiLegacyNavigationSetting, siteUrlSetting } from '../../lib/instanceSettings';

/** The OSAI Defense sites, linked the same way on each of them. */
const zaptoSites = {
  website: "https://osai-defense.zapto.org",
  chat: "https://osai-defense-chat.zapto.org",
  rocket: "https://osai-defense-rocket.zapto.org",
};

export function getOsaiSites() {
  const forumOrigin = new URL(siteUrlSetting.get("LessWrong")).origin;
  return forumOrigin === "https://forum.osaid.io" && !osaiLegacyNavigationSetting.get("LessWrong") ? {
    website: "https://osaid.io",
    chat: "https://mm.osaid.io",
    rocket: "https://chat.osaid.io",
  } : zaptoSites;
}
