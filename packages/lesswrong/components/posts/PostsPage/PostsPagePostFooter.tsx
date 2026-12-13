import { siteThemeSetting } from '@/lib/instanceSettings';
import { useForumType } from '@/components/hooks/useForumType';
import React from 'react';
import { registerComponent } from '../../../lib/vulcan-lib/components';
import { AnalyticsContext } from "../../../lib/analyticsEvents";
import { MAX_COLUMN_WIDTH } from './constants';
import { getVotingSystemByName } from '../../../lib/voting/getVotingSystem';
import { isFriendlyUI } from '../../../themes/forumTheme';
import classNames from 'classnames';
import PostsVote, { getPostBottomVoteComponent } from "../../votes/PostsVote";
import BookmarkButton from "../BookmarkButton";
import SharePostButton from "../SharePostButton";
import PostActionsButton from "../../dropdowns/posts/PostActionsButton";
import BottomNavigation from "../../sequences/BottomNavigation";
import PingbacksList from "../PingbacksList";
import FooterTagList from "../../tagging/FooterTagList";
import { SuspenseWrapper } from '@/components/common/SuspenseWrapper';
import { postBottomSecondaryVotingComponents } from '@/lib/voting/votingSystemComponents';
import type { VotingSystemName } from '@/lib/voting/votingSystemNames';
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';
import { breakpoints } from '@/lib/breakpoints';

const styles = defineStyles("PostsPagePostFooter", (theme: ThemeType) => ({
  endSealSection: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center',
    gap: 10,
    margin: '14px 0 2px',
    '&::before, &::after': {
      content: '""',
      borderTop: '2px solid light-dark(#0a1730, #8fb0ff)',
    },
    '@media print': { display: 'none' },
  },
  voteCaption: {
    display: 'block',
    textAlign: 'center',
    margin: '0 0 12px',
    color: 'light-dark(#43536c, #c4cfe3)',
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 12,
    '@media print': { display: 'none' },
  },
  osaiTags: {
    margin: '8px 0 12px',
  },
  footerSection: {
    display: 'flex',
    columnGap: 20,
    alignItems: 'center',
    fontSize: '1.4em'
  },
  bookmarkButton: {
    marginBottom: -5,
    height: 22,
    color: theme.palette.grey[600],
    "&:hover": {
      opacity: 0.5,
    },
  },
  actions: {
    "&:hover": {
      opacity: 0.5,
    },
    '& svg': {
      color: 'inherit' // this is needed for the EAF version of the icon
    },
  },
  voteBottom: {
    position: 'relative',
    fontSize: 42,
    textAlign: 'center',
    display: 'inline-block',
    marginLeft: 'auto',
    marginRight: 'auto',
    marginBottom: 40,
    "@media print": { display: "none" },
  },
  secondaryInfoRight: {
    flex: 'none',
    display: 'flex',
    columnGap: 20,
    color: theme.palette.text.dim3,
  },
  bottomNavigation: {
    width: 640,
    margin: 'auto',
    [breakpoints.down('sm')]: {
      width:'100%',
      maxWidth: MAX_COLUMN_WIDTH
    }
  },
  lwVote: {
    marginTop: 66,
    marginBottom: 70,
  },
  footerTagList: {
    marginTop: 16,
    marginBottom: 66,
    [breakpoints.up('sm')]: {
      display: 'none',
    }
  }
}));

const PostsPagePostFooter = ({post, sequenceId}: {
  post: PostsWithNavigation|PostsWithNavigationAndRevision|PostsListWithVotes,
  sequenceId: string|null,
}) => {
  const { isLW, forumType } = useForumType();
  const osai = siteThemeSetting.get(forumType) === "osai";
  const classes = useStyles(styles);
  const votingSystemName = (post.votingSystem || "default") as VotingSystemName;
  const votingSystem = getVotingSystemByName(votingSystemName);
  const showEndSeal = osai && !post.shortform && !getPostBottomVoteComponent(votingSystemName);
  const PostBottomSecondaryVotingComponent = postBottomSecondaryVotingComponents[votingSystemName]?.() ?? null;

  return <>
    {showEndSeal && <>
      <div className={classes.endSealSection}>
        <AnalyticsContext pageSectionContext="lowerVoteButton">
          <PostsVote post={post} useHorizontalLayout isFooter endSeal />
        </AnalyticsContext>
      </div>
      <span className={classes.voteCaption} aria-hidden="true">Post votes</span>
    </>}
    {!post.shortform && !post.isEvent &&
      <SuspenseWrapper name="FooterTagList">
        <AnalyticsContext pageSectionContext="tagFooter">
          <div className={osai ? classes.osaiTags : classes.footerTagList}>
            <FooterTagList post={post}/>
          </div>
        </AnalyticsContext>
      </SuspenseWrapper>
    }
    {!post.shortform && isLW &&
      <>
        <div className={classes.footerSection}>
          {!showEndSeal && <div className={classNames(classes.voteBottom, classes.lwVote)}>
            <AnalyticsContext pageSectionContext="lowerVoteButton">
              <PostsVote post={post} useHorizontalLayout={isFriendlyUI()} isFooter />
            </AnalyticsContext>
          </div>}
          {isFriendlyUI() && <div className={classes.secondaryInfoRight}>
            <BookmarkButton documentId={post._id} collectionName="Posts" initial={post.isBookmarked} className={classes.bookmarkButton} placement='bottom-start' />
            <SharePostButton post={post} />
            <span className={classes.actions}>
              <AnalyticsContext pageElementContext="tripleDotMenu">
                <PostActionsButton post={post} includeBookmark={!isFriendlyUI()} />
              </AnalyticsContext>
            </span>
          </div>}
        </div>
        {PostBottomSecondaryVotingComponent &&
          <PostBottomSecondaryVotingComponent
            document={post}
            votingSystem={votingSystem}
            isFooter
          />
        }
      </>
    }
    {sequenceId && <div className={classes.bottomNavigation}>
      {('sequence' in post) && <AnalyticsContext pageSectionContext="bottomSequenceNavigation">
        <BottomNavigation post={post}/>
      </AnalyticsContext>}
    </div>}

    <SuspenseWrapper name="pingbacks">
      <AnalyticsContext pageSectionContext="pingbacks">
        <PingbacksList postId={post._id}/>
      </AnalyticsContext>
    </SuspenseWrapper>
  </>
}

export default registerComponent("PostsPagePostFooter", PostsPagePostFooter, {
  areEqual: "auto",
});
