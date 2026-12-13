import { frontpageGuidelinesLW, defaultGuidelinesLW } from './LWModerationGuidelinesContent';
import { lessWrongCommunityContentSetting, siteThemeSetting, type ForumTypeString } from '@/lib/instanceSettings';

function showsLessWrongGuidelines(forumType: ForumTypeString) {
  return lessWrongCommunityContentSetting.get(forumType) && siteThemeSetting.get(forumType) !== 'osai';
}

export const getFrontpageGuidelines = (forumType: ForumTypeString) =>
  showsLessWrongGuidelines(forumType) ? frontpageGuidelinesLW : "";
export const getDefaultGuidelines = (forumType: ForumTypeString) =>
  showsLessWrongGuidelines(forumType) ? defaultGuidelinesLW : "";
