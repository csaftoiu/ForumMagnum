import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { breakpoints } from '@/lib/breakpoints';
import { mainSiteUrlSetting } from '@/lib/instanceSettings';
import { getAllTagsPath } from '@/lib/pathConstants';
import { Link } from '@/lib/reactRouterWrapper';
import { osaiNavyText } from './osaiColors';
import OsaiLogo from './OsaiLogo';

const styles = defineStyles('OsaiHeader', (theme: ThemeType) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    flexGrow: 1,
    minWidth: 0,
    gap: 36,
    fontFamily: theme.palette.fonts.sansSerifStack,
  },
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    color: theme.palette.text.alwaysWhite,
    fontSize: 20,
    lineHeight: 1,
    whiteSpace: 'nowrap',
    '&:hover': {
      opacity: 0.85,
    },
  },
  osai: {
    fontWeight: 850,
    letterSpacing: '0.02em',
  },
  defense: {
    marginLeft: 6,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 22,
    fontStyle: 'italic',
    fontWeight: 600,
    [breakpoints.down('xs')]: {
      display: 'none',
    },
  },
  links: {
    display: 'flex',
    gap: 26,
    fontSize: 15,
    fontWeight: 600,
    [breakpoints.down('sm')]: {
      display: 'none',
    },
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    color: osaiNavyText,
    whiteSpace: 'nowrap',
    '&:hover': {
      color: theme.palette.text.alwaysWhite,
      opacity: 1,
    },
  },
  join: {
    display: 'inline-flex',
    alignItems: 'center',
    alignSelf: 'center',
    height: 40,
    marginLeft: 8,
    marginRight: 8,
    padding: '0 18px',
    borderRadius: 20,
    background: theme.palette.buttons.alwaysPrimary,
    color: theme.palette.text.alwaysWhite,
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 15,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    '&:hover': {
      opacity: 0.9,
    },
  },
}));

/** Logo and links for the left of the header. */
export const OsaiHeaderBrand = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const mainSiteUrl = mainSiteUrlSetting.get(forumType);

  const brand = <>
    <OsaiLogo size={32} />
    <span><span className={classes.osai}>OSAI</span><span className={classes.defense}>Defense</span></span>
  </>;

  return <div className={classes.root}>
    {mainSiteUrl
      ? <a href={`${mainSiteUrl}/`} className={classes.brand} aria-label="OSAI Defense main site">{brand}</a>
      : <Link to="/" className={classes.brand} aria-label="OSAI Defense forum, home">{brand}</Link>}
    <nav className={classes.links} aria-label="OSAI Defense">
      <Link to="/" className={classes.link}>Forum</Link>
      <Link to={getAllTagsPath()} className={classes.link}>Wiki</Link>
      {mainSiteUrl && <>
        <a href={`${mainSiteUrl}/policy-tracker/`} className={classes.link}>Policy tracker</a>
        <a href={`${mainSiteUrl}/`} className={classes.link}>Main site</a>
      </>}
    </nav>
  </div>;
};

export const OsaiJoinButton = () => {
  const classes = useStyles(styles);
  return <Link to="/login?signup=true" className={classes.join}>Join</Link>;
};
