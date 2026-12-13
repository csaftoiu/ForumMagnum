import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { lessWrongCommunityContentSetting } from '@/lib/instanceSettings';
import CoreMenuItems from './CoreMenuItems';
import { useOsaiHomeRail } from '../../osai/useOsaiHomeRail';

import { compassIcon } from '../../icons/compassIcon';
import { questionsGlobeIcon } from '../../icons/questionsGlobeIcon';
import { BookIcon } from '../../icons/bookIcon'
import { allPostsIcon } from '../../icons/allPostsIcon';
import { AboutQuestionIcon } from '../../icons/aboutQuestionIcon';

import TabNavigationDivider from './TabNavigationDivider';
import TabNavigationItem from './TabNavigationItem';
import { useTabNavigationMenuContext } from './TabNavigationMenuContext';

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
  const osaiRail = useOsaiHomeRail();

  if (forumType === 'LessWrong') {
    return <CoreMenuItems hideHome={inDrawer && !osaiRail} osaiRail={osaiRail} />;
  }
  if (isAF && lessWrongCommunityContentSetting.get(forumType)) return <AlignmentForumMenuItems />;
  return <CoreMenuItems />;
};

export default TabNavigationMenuItems;
