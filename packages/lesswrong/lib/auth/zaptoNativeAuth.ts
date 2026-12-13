import { siteUrlSetting, type ForumTypeString } from '@/lib/instanceSettings';

export const ZAPTO_FORUM_ORIGIN = 'https://osai-defenders.zapto.org';

export function zaptoNativeAuthEnabled(forumType: ForumTypeString) {
  return forumType === 'LessWrong' && siteUrlSetting.get(forumType) === ZAPTO_FORUM_ORIGIN;
}
