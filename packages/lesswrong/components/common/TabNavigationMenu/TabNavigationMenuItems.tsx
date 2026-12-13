import React from 'react';
import { getAllTagsPath } from '@/lib/pathConstants';
import { useForumType } from '@/components/hooks/useForumType';
import { lessWrongCommunityContentSetting } from '@/lib/instanceSettings';
import CoreMenuItems from './CoreMenuItems';

import { compassIcon } from '../../icons/compassIcon';
import { questionsGlobeIcon } from '../../icons/questionsGlobeIcon';
import { conceptsIcon } from '../../icons/conceptsIcon';
import { BookIcon } from '../../icons/bookIcon'
import { allPostsIcon } from '../../icons/allPostsIcon';
import { AboutQuestionIcon } from '../../icons/aboutQuestionIcon';

import TabNavigationDivider from './TabNavigationDivider';
import TabNavigationItem from './TabNavigationItem';
import { getOsaiSites, ROCKET_CHAT_LIVE } from '../../layout/OsaiSiteBrand';
import ForumIcon from '../ForumIcon';

// OSAI Defenders: the forum and wiki only; LessWrong's library, events and
// promotions are not part of this site.
const LessWrongMenuItems = () => {
  const sites = getOsaiSites();
  return <>
    <TabNavigationItem
      id="home"
      title="Home"
      link="/"
      icon={compassIcon}
      tooltip="Latest posts and comments."
    />
    <TabNavigationItem
      id="allPosts"
      title="All Posts"
      link="/allPosts"
      icon={allPostsIcon}
      tooltip="See all posts, filtered and sorted however you like."
    />
    <TabNavigationItem
      id="concepts"
      title="Wiki"
      link={getAllTagsPath()}
      icon={conceptsIcon}
      tooltip="The OSAI Defenders wiki: every page and topic."
    />
    {/* The other OSAI Defense sites; on narrow screens the header has no room for them. */}
    <TabNavigationDivider />
    {/* Icons are required: the compact phone drawer shows icon items only. */}
    <TabNavigationItem id="osaiWebsite" title="Website" link={sites.website} icon={<ForumIcon icon="Link" />} tooltip="OSAI Defense website" />
    <TabNavigationItem id="osaiChat" title={ROCKET_CHAT_LIVE ? "Mattermost" : "Chat"} link={sites.chat} icon={<ForumIcon icon="ChatBubbleLeftRight" />} tooltip="OSAI Defense chat (Mattermost)" />
    {ROCKET_CHAT_LIVE && <TabNavigationItem id="osaiRocket" title="Rocket.Chat" link={sites.rocket} icon={<ForumIcon icon="Comment" />} tooltip="OSAI Defense chat (Rocket.Chat)" />}
  </>;
};

const AlignmentForumMenuItems = () => <>
  <TabNavigationItem
    id="home"
    title="Home"
    link="/"
    icon={compassIcon}
    tooltip="Latest posts, comments and curated content."
  />
  <TabNavigationItem
    id="library"
    title="Library"
    link="/library"
    icon={<BookIcon />}
    tooltip="Curated collections of the AI Alignment Forum's best writing."
  />
  <TabNavigationItem
    id="questions"
    title="Questions"
    link="/questions"
    icon={questionsGlobeIcon}
    tooltip={<div>
      <div>• Ask simple newbie questions.</div>
      <div>• Collaborate on open research questions.</div>
      <div>• Pose and resolve confusions.</div>
    </div>}
  />
  <TabNavigationItem
    id="allPosts"
    title="All Posts"
    link="/allPosts"
    icon={allPostsIcon}
    tooltip="See all posts, filtered and sorted however you like."
  />
  <TabNavigationDivider />
  <TabNavigationItem
    subItem
    id="about"
    title="About"
    link="/about"
    compactIcon={<AboutQuestionIcon />}
  />
</>;

const TabNavigationMenuItems = () => {
  const { isAF, forumType } = useForumType();
  if (!lessWrongCommunityContentSetting.get(forumType)) return <CoreMenuItems />;
  return isAF ? <AlignmentForumMenuItems /> : <LessWrongMenuItems />;
};

export default TabNavigationMenuItems;
