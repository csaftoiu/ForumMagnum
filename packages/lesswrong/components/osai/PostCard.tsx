import React from 'react';
import classNames from 'classnames';
import { useForumType } from '@/components/hooks/useForumType';
import { InteractionWrapper, useClickableCell } from '@/components/common/useClickableCell';
import { useRecordPostView } from '@/components/hooks/useRecordPostView';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import FormatDate from '@/components/common/FormatDate';
import ForumIcon from '@/components/common/ForumIcon';
import { useOsaiHomeRail } from './useOsaiHomeRail';
import railStyles from './osaiHomeRail.module.css';
import PostActionsButton from '@/components/dropdowns/posts/PostActionsButton';
import PostsUserAndCoauthors from '@/components/posts/PostsUserAndCoauthors';
import { breakpoints } from '@/lib/breakpoints';
import { postGetCommentCount, postGetCommentsUrl, postGetKarma, postGetPageUrl } from '@/lib/collections/posts/helpers';
import { tagGetUrl } from '@/lib/collections/tags/helpers';
import { Link } from '@/lib/reactRouterWrapper';

const styles = defineStyles('PostCard', (theme: ThemeType) => ({
  root: {
    marginBottom: 12,
    padding: '20px 22px 14px',
    background: theme.palette.panelBackground.default,
    border: theme.palette.greyBorder('1px', 0.1),
    borderRadius: 14,
    cursor: 'pointer',
    fontFamily: theme.palette.fonts.sansSerifStack,
    transition: 'border-color 0.15s',
    '&:hover': {
      borderColor: theme.palette.primary.main,
    },
    [breakpoints.down('xs')]: {
      padding: '18px 18px 12px',
    },
  },
  labels: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 12px',
    marginBottom: 6,
    fontSize: 13,
    fontWeight: 700,
    color: theme.palette.link.color,
  },
  title: {
    margin: 0,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 23,
    lineHeight: 1.25,
    fontWeight: 600,
    color: theme.palette.text.normal,
    overflowWrap: 'anywhere',
    '& a:hover': {
      color: theme.palette.link.color,
      opacity: 1,
    },
    [breakpoints.down('xs')]: {
      fontSize: 21,
    },
  },
  read: {
    color: theme.palette.text.dim,
  },
  excerpt: {
    margin: '8px 0 0',
    fontSize: 15,
    lineHeight: 1.5,
    color: theme.palette.text.dim,
    display: '-webkit-box',
    '-webkit-line-clamp': 2,
    '-webkit-box-orient': 'vertical',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    fontSize: 14,
    color: theme.palette.text.dim,
  },
  avatar: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: 28,
    height: 28,
    borderRadius: '50%',
    background: theme.palette.background.primaryDim,
    color: theme.palette.link.color,
    fontSize: 13,
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  author: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: 600,
    color: theme.palette.text.normal,
  },
  nowrap: {
    flexShrink: 0,
    whiteSpace: 'nowrap',
  },
  points: {
    [breakpoints.down('xs')]: {
      display: 'none',
    },
  },
  replies: {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    minHeight: 44,
    marginLeft: 'auto',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    color: theme.palette.link.color,
  },
}));

const pluralize = (count: number, word: string, plural: string) => `${count} ${count === 1 ? word : plural}`;

/** A post on the home page: topic, title, two lines of the text, author and replies. */
const PostCard = ({ post, pinned }: { post: PostsListWithVotes, pinned: boolean }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const { isRead } = useRecordPostView(post);
  const postUrl = postGetPageUrl(post);
  const { onClick } = useClickableCell({ href: postUrl, ignoreLinks: true });

  const excerpt = post.contents?.plaintextDescription;
  const authorName = post.hideAuthor ? null : post.user?.displayName;
  const tag = post.tags[0];
  const replyCount = postGetCommentCount(post, forumType);
  const points = postGetKarma(post, forumType);
  const osaiHomeRail = useOsaiHomeRail();

  return <article className={classNames(classes.root, osaiHomeRail && railStyles.post)} onClick={onClick}>
    {osaiHomeRail && <div className={railStyles.score}>
      <strong>{points}</strong><span>{points === 1 ? 'point' : 'points'}</span>
    </div>}
    {(pinned || tag) && <div className={classes.labels}>
      {pinned && <span>Pinned</span>}
      {tag && <Link to={tagGetUrl(tag)}>{tag.name}</Link>}
    </div>}
    <h2 className={classNames(classes.title, { [classes.read]: isRead })}>
      <Link to={postUrl}>{post.title}</Link>
    </h2>
    {excerpt && <p className={classes.excerpt}>{excerpt}</p>}
    <div className={classes.footer}>
      {authorName && <span className={classes.avatar} aria-hidden="true">{[...authorName][0]}</span>}
      <span className={classes.author}><PostsUserAndCoauthors post={post} abbreviateIfLong /></span>
      <span className={classes.nowrap}><FormatDate date={post.postedAt} /></span>
      {!osaiHomeRail && <span className={classNames(classes.nowrap, classes.points)}>
        {pluralize(points, 'point', 'points')}
      </span>}
      <Link to={postGetCommentsUrl(post)} className={classes.replies}>
        {osaiHomeRail && <ForumIcon icon="Comment" className={railStyles.replyIcon} />}
        {replyCount ? pluralize(replyCount, 'reply', 'replies') : 'Reply'}
      </Link>
      <InteractionWrapper><PostActionsButton post={post} autoPlace buttonLabel={osaiHomeRail ? `Post actions for ${post.title}` : undefined} /></InteractionWrapper>
    </div>
  </article>;
};

export default PostCard;
