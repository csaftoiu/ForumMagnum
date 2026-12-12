import React from 'react';
import { defineStyles, useStyles } from '../hooks/useStyles';
import { Link } from '../../lib/reactRouterWrapper';

/** The OSAI Defense sites, linked the same way on each of them. */
export const OSAI_SITES = {
  website: "https://osai-defense.zapto.org",
  forum: "https://osai-defenders.zapto.org",
  chat: "https://osai-defense-chat.zapto.org",
  rocket: "https://osai-defense-rocket.zapto.org",
};

/**
 * Set to true once the Rocket.Chat site is live: the nav then names the two
 * chats "Mattermost" and "Rocket.Chat". While false, no link to it is shown.
 */
export const ROCKET_CHAT_LIVE = true;

const styles = defineStyles('OsaiSiteBrand', (theme: ThemeType) => ({
  brand: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 10,
    color: theme.palette.header.text,
    '&:hover': { textDecoration: 'none', opacity: 0.85 },
  },
  word: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '0.32em',
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 19,
    lineHeight: 1,
    letterSpacing: '-0.01em',
  },
  osai: {
    fontWeight: 850,
    letterSpacing: '0.02em',
  },
  defense: {
    fontFamily: theme.palette.fonts.serifStack,
    fontWeight: 600,
    fontStyle: 'italic',
    fontSize: '1.12em',
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginLeft: 24,
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 15,
    fontWeight: 500,
  },
  navLink: {
    color: theme.palette.header.text,
    padding: '6px 10px',
    borderRadius: 6,
    whiteSpace: 'nowrap',
    '&:hover': { textDecoration: 'none', background: 'rgba(10,23,48,0.06)' },
  },
  current: {
    fontWeight: 700,
    boxShadow: `inset 0 -2px 0 ${theme.palette.primary.main}`,
    borderRadius: 0,
  },
}));

export const OsaiLogo = ({ showWord = true }: { showWord?: boolean }) => {
  const classes = useStyles(styles);
  const fg = "currentColor";
  return <Link to="/" className={classes.brand} aria-label="OSAI Defense Forum & Wiki home">
    <svg width={30} height={30} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      {/* An open ring: the circle never closes, and the nodes sit on the outside of it. */}
      <path d="M20 4.5a15.5 15.5 0 1 1-13.4 7.7" fill="none" stroke={fg} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="6.6" cy="12.2" r="3.1" fill="#1f5fff" />
      <circle cx="20" cy="20" r="4.2" fill={fg} />
      <circle cx="12.3" cy="5.9" r="1.7" fill="#1f5fff" />
    </svg>
    {showWord && <span className={classes.word}>
      <span className={classes.osai}>OSAI</span><span className={classes.defense}>Defense</span>
    </span>}
  </Link>;
}

export const OsaiSiteNav = ({ className }: { className?: string }) => {
  const classes = useStyles(styles);
  return <nav className={`${classes.nav} ${className ?? ""}`} aria-label="OSAI Defense sites">
    <a className={classes.navLink} href={OSAI_SITES.website}>Website</a>
    <a className={`${classes.navLink} ${classes.current}`} href={OSAI_SITES.forum} aria-current="page">Forum &amp; Wiki</a>
    <a className={classes.navLink} href={OSAI_SITES.chat}>{ROCKET_CHAT_LIVE ? "Mattermost" : "Chat"}</a>
    {ROCKET_CHAT_LIVE && <a className={classes.navLink} href={OSAI_SITES.rocket}>Rocket.Chat</a>}
  </nav>;
}
