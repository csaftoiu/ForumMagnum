import { siteThemeSetting, siteUrlSetting, type ForumTypeString } from '@/lib/instanceSettings';

export function osaiHomeRailEnabled(forumType: ForumTypeString) {
  return siteThemeSetting.get(forumType) === 'osai'
    && siteUrlSetting.get(forumType) === 'https://osai-defenders.zapto.org';
}
