import React from 'react';
import { getAllTagsPath } from '@/lib/pathConstants';
import { homeIntroSetting, siteNameWithArticleSetting } from '@/lib/instanceSettings';
import { useForumType } from '@/components/hooks/useForumType';

import { homeIcon } from '../../osai/homeIcon';
import { conceptsIcon } from '../../icons/conceptsIcon';
import { allPostsIcon } from '../../icons/allPostsIcon';
import { AboutQuestionIcon } from '../../icons/aboutQuestionIcon';

import TabNavigationItem from './TabNavigationItem';

// The navigation for a site with lessWrongCommunityContent off: only pages
// that hold the site's own content.
const CoreMenuItems = ({ hideHome = false }: { hideHome?: boolean }) => {
  const { forumType } = useForumType();
  const intro = homeIntroSetting.get(forumType);
  return <>
    {!hideHome && <TabNavigationItem
      id="home"
      title="Home"
      link="/"
      icon={homeIcon}
      tooltip="Latest posts, comments and curated content."
    />}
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
      tooltip={`Reference pages written by the ${siteNameWithArticleSetting.get(forumType)} community`}
    />
    {intro && <TabNavigationItem
      id="about"
      title={intro.aboutLabel}
      shortTitle="About"
      link={intro.aboutUrl}
      icon={<AboutQuestionIcon />}
    />}
  </>;
};

export default CoreMenuItems;
