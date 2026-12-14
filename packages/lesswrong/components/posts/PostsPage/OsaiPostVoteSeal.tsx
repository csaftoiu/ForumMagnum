import React from "react";
import classNames from "classnames";
import { AnalyticsContext } from "@/lib/analyticsEvents";
import { defineStyles } from "@/components/hooks/defineStyles";
import { useStyles } from "@/components/hooks/useStyles";
import PostsVote from "../../votes/PostsVote";

import { POST_VOTE_SEAL_HEIGHT } from "../../votes/PostsVoteDefault";

const frontispieceCaptionGap = 3;
const frontispieceCaptionLineHeight = 15;
export const FRONTISPIECE_WASH_BOTTOM = (POST_VOTE_SEAL_HEIGHT / 2) + frontispieceCaptionGap + frontispieceCaptionLineHeight;

const styles = defineStyles("OsaiPostVoteSeal", (theme: ThemeType) => ({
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
  frontispiece: {
    '&&': { margin: 0 },
  },
  frontispieceCaption: {
    '&&': { margin: `${frontispieceCaptionGap}px 0 0`, lineHeight: `${frontispieceCaptionLineHeight}px` },
  },
}));

export default function OsaiPostVoteSeal({post, frontispiece = false}: {
  post: PostsWithVotes;
  frontispiece?: boolean;
}) {
  const classes = useStyles(styles);
  return <>
    <div className={classNames(classes.endSealSection, frontispiece && classes.frontispiece)}>
      <AnalyticsContext pageSectionContext={frontispiece ? "postHeaderVote" : "lowerVoteButton"}>
        <PostsVote post={post} useHorizontalLayout isFooter endSeal />
      </AnalyticsContext>
    </div>
    <span className={classNames(classes.voteCaption, frontispiece && classes.frontispieceCaption)} aria-hidden="true">Post votes</span>
  </>;
}
