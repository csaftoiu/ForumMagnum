import React, { useContext } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { lessWrongCommunityContentSetting } from '@/lib/instanceSettings';
import CoreMenuItems from './CoreMenuItems';

import { compassIcon } from '../../icons/compassIcon';
import { questionsGlobeIcon } from '../../icons/questionsGlobeIcon';
import { BookIcon } from '../../icons/bookIcon'
import { allPostsIcon } from '../../icons/allPostsIcon';
import { AboutQuestionIcon } from '../../icons/aboutQuestionIcon';

import TabNavigationDivider from './TabNavigationDivider';
import TabNavigationItem from './TabNavigationItem';
import { getOsaiSites } from '../../layout/OsaiSiteBrand';
import { OsaiSharedAuthContext } from '../../layout/OsaiSharedAuth';
import { useTabNavigationMenuContext } from './TabNavigationMenuContext';
import { homeIcon } from '../../osai/homeIcon';
import ForumIcon from '../ForumIcon';

const OsaiSiteMenuItems = () => {
  const sites = getOsaiSites();
  const sharedAuth = useContext(OsaiSharedAuthContext);
  return <>
    <TabNavigationDivider />
    <nav aria-label="OSAI Defense sites">
      <TabNavigationItem id="osaiWebsite" title="Website" link={sharedAuth?.websiteOrigin ?? sites.website}
        icon={<ForumIcon icon="Link" />} sameTab />
      <TabNavigationItem id="home" title="Forum & Wiki" link="/" icon={homeIcon} currentSite />
      <TabNavigationItem id="osaiChat" title="Mattermost" link={sharedAuth?.mattermostOrigin ?? sites.chat}
        icon={<ForumIcon icon="ChatBubbleLeftRight" />} sameTab />
      <TabNavigationItem id="osaiRocket" title="Rocket.Chat" link={sharedAuth?.rocketOrigin ?? sites.rocket}
        icon={<ForumIcon icon="Comment" />} sameTab />
    </nav>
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
  const { inDrawer } = useTabNavigationMenuContext();

  if (forumType === 'LessWrong') {
    return <>
      <CoreMenuItems hideHome={inDrawer} />
      {inDrawer && <OsaiSiteMenuItems />}
    </>;
  }
  if (isAF && lessWrongCommunityContentSetting.get(forumType)) return <AlignmentForumMenuItems />;
  return <CoreMenuItems />;
};

export default TabNavigationMenuItems;
