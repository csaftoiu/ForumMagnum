import { useForumType } from '@/components/hooks/useForumType';
import React, { Ref } from 'react';
import classNames from 'classnames';
import { useVote } from './withVote';
import { useVoteButtonsDisabled } from './useVoteButtonsDisabled';
import { VotingSystem } from '@/lib/voting/votingSystemTypes';
import { isFriendlyUI } from '../../themes/forumTheme';
import { TooltipRef, TooltipSpan } from '../common/FMTooltip';
import OverallVoteButton from "./OverallVoteButton";
import { Typography } from "../common/Typography";
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';

const endSealButtonSize = 44;
const endSealPadding = 2;
const endSealBorder = 1;
export const POST_VOTE_SEAL_HEIGHT = endSealButtonSize + (2 * (endSealPadding + endSealBorder));

const styles = defineStyles("PostsVoteDefault", (theme: ThemeType) => ({
  voteBlock: {
    width: 50,
  },
  voteBlockHorizontal: {
    display: 'flex',
    flexDirection: 'row-reverse',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  endSeal: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: endSealPadding,
    border: `${endSealBorder}px solid light-dark(#0a1730, #8fb0ff)`,
    borderRadius: 40,
    background: 'light-dark(#fff, #172238)',
    color: 'light-dark(#1749cc, #8fb0ff)',
    '& button': {
      width: endSealButtonSize,
      height: endSealButtonSize,
      borderRadius: 30,
      fontSize: 40,
      '&:hover': { background: 'light-dark(#e6edff, #243857)' },
      '&:focus-visible': { outline: '2px solid #1749cc', outlineOffset: 2 },
      '& svg:first-child': { opacity: 1 },
      '&[aria-pressed=false] svg:first-child': {
        fill: 'light-dark(#1749cc, #8fb0ff)',
      },
      // Unvoted and voted arrows are both blue here, so mark the vote with a ring.
      '&[aria-pressed=true]': {
        background: 'light-dark(#dce6ff, #2b4370)',
        boxShadow: 'inset 0 0 0 2px currentColor',
      },
    },
  },
  endSealScore: {
    minWidth: 28,
    textAlign: 'center',
    '&&': {
      color: 'light-dark(#0a1730, #fff)',
      font: `700 22px/1 ${theme.palette.fonts.serifStack}`,
    },
    fontVariantNumeric: 'tabular-nums',
  },
  voteBlockFooter: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    // Inline line boxes differ between browsers; size these rows to the arrows.
    '& $upvote, & $downvote': {
      display: 'flex',
      margin: 0,
    },
    '& $downvote': {
      marginTop: -3,
    },
    '& $voteScores': {
      margin: 0,
    },
  },
  upvote: {
    marginBottom: -21
  },
  upvoteHorizontal: {
    marginTop: -8
  },
  downvote: {
    marginTop: -28
  },
  downvoteHorizontal: {
    marginTop: -6
  },
  voteScores: {
    margin:"15%",
    
    ...(theme.isLW && {
      margin: "25% 15% 15% 15%"
    }),
    ...(theme.isAF && {
      fontVariantNumeric: "lining-nums",
    }),
  },
  voteScoresHorizontal: {
    margin: '0 12px'
  },
  voteScore: {
    color: theme.palette.grey[500],
    position: 'relative',
    zIndex: theme.zIndexes.postsVote,
    fontSize: '55%'
  },
  voteScoreFooter: {
    fontSize: 18,
    fontWeight: 500,
  },
  voteScoreGoodHeart: {
    ...theme.typography.commentStyle,
    color: theme.palette.grey[700],
    fontSize: '45%',
    textAlign: "center",
  },
  secondaryVoteScore: {
    fontSize: '35%',
    marginBottom: 2,
  },
  tooltip: {
    color: theme.palette.grey[500],
    fontSize: '1rem',
    backgroundColor: theme.palette.panelBackground.default,
    transition: 'opacity 150ms cubic-bezier(0.4, 0, 1, 1) 0ms',
    marginLeft: 0,
    paddingTop: 0
  },
}));

const PostsVoteDefault = ({
  post,
  useHorizontalLayout,
  votingSystem,
  isFooter,
  endSeal,
}: {
  post: PostsWithVotes,
  /** if true, display the vote arrows to the left & right of the score */
  useHorizontalLayout?: boolean,
  votingSystem?: VotingSystem<PostsWithVotes>,
  isFooter?: boolean,
  endSeal?: boolean,
}) => {
  const { isAF } = useForumType();
  const classes = useStyles(styles);
  const voteProps = useVote(post, "Posts", votingSystem);

  const {fail, reason: whyYouCantVote} = useVoteButtonsDisabled();
  const canVote = !fail;

  let tooltipPlacement: "left"|"right"|"top" = isFriendlyUI() ? "left" : "right";
  if (useHorizontalLayout) {
    tooltipPlacement = "top";
  }

  const upvote = <TooltipRef
    title={whyYouCantVote ?? "Click-and-hold for strong vote (click twice on mobile)"}
    placement={tooltipPlacement}
    popperClassName={classes.tooltip}
  >
    {(ref: Ref<HTMLDivElement>) => <div ref={ref} className={classNames({
      [classes.upvote]: !useHorizontalLayout,
      [classes.upvoteHorizontal]: useHorizontalLayout && !endSeal,
    })}>
      <OverallVoteButton
        orientation="up"
        color="secondary"
        upOrDown="Upvote"
        enabled={canVote}
        {...voteProps}
      />
    </div>}
  </TooltipRef>;
  const score = <div className={classNames({
    [classes.voteScores]: !useHorizontalLayout,
    [classes.voteScoresHorizontal]: useHorizontalLayout && !endSeal,
  })}>
    <TooltipSpan
      title={`${voteProps.voteCount} ${voteProps.voteCount === 1 ? "Vote" : "Votes"}`}
      placement={tooltipPlacement}
      popperClassName={classes.tooltip}
      hideOnTouchScreens
    >
      <Typography
        variant="headline"
        className={classNames(classes.voteScore, {
          [classes.voteScoreFooter]: isFooter && !endSeal,
          [classes.endSealScore]: endSeal,
        })}
      >
        {voteProps.baseScore}
      </Typography>
    </TooltipSpan>

    {!!post.af && !!post.afBaseScore && !isAF &&
      <TooltipSpan
        title="AI Alignment Forum karma"
        placement={tooltipPlacement}
        popperClassName={classes.tooltip}
      >
        <Typography
          variant="headline"
          className={classNames(classes.voteScore, classes.secondaryVoteScore, {
            [classes.voteScoreFooter]: isFooter,
          })}>
          Ω {post.afBaseScore}
        </Typography>
      </TooltipSpan>
    }
  </div>;
  const downvote = <TooltipRef
    title={whyYouCantVote ?? "Click-and-hold for strong vote (click twice on mobile)"}
    placement={tooltipPlacement}
    popperClassName={classes.tooltip}
  >
    {(ref: Ref<HTMLDivElement>) => <div ref={ref} className={classNames({
      [classes.downvote]: !useHorizontalLayout,
      [classes.downvoteHorizontal]: useHorizontalLayout && !endSeal,
    })}>
      <OverallVoteButton
        orientation="down"
        color="error"
        upOrDown="Downvote"
        enabled={canVote}
        {...voteProps}
      />
    </div>}
  </TooltipRef>;

  return (
    <div role={endSeal ? "group" : undefined} aria-label={endSeal ? "Post votes" : undefined} className={classNames({
      [classes.endSeal]: endSeal,
      [classes.voteBlock]: !useHorizontalLayout,
      [classes.voteBlockHorizontal]: useHorizontalLayout && !endSeal,
      [classes.voteBlockFooter]: isFooter && !useHorizontalLayout,
    })}>
      {endSeal ? downvote : upvote}
      {score}
      {endSeal ? upvote : downvote}
    </div>
  );
}

export default PostsVoteDefault;
