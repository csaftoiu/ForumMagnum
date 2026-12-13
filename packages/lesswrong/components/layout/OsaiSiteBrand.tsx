import React from 'react';
import { defineStyles, useStyles } from '../hooks/useStyles';
import { osaiLegacyNavigationSetting, siteUrlSetting } from '../../lib/instanceSettings';
import { Link } from '../../lib/reactRouterWrapper';
import { osaiAccountHref, osaiAccountLinkProps } from "@/lib/auth/osaiAccountLinks";

/** The OSAI Defense sites, linked the same way on each of them. */
const zaptoSites = {
  website: "https://osai-defense.zapto.org",
  chat: "https://osai-defense-chat.zapto.org",
  rocket: "https://osai-defense-rocket.zapto.org",
};

export function getOsaiSites() {
  const forumOrigin = new URL(siteUrlSetting.get("LessWrong")).origin;
  return forumOrigin === "https://forum.osaid.io" && !osaiLegacyNavigationSetting.get("LessWrong") ? {
    website: "https://osaid.io",
    chat: "https://mm.osaid.io",
    rocket: "https://chat.osaid.io",
  } : zaptoSites;
}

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
  bar: {
    background: '#fbf8f1',
    borderBottom: '1px solid #e3dccb',
    '@media print': { display: 'none' },
  },
  inner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    maxWidth: 1240,
    boxSizing: 'border-box',
    margin: '0 auto',
    paddingInline: 'clamp(1.1rem, 0.6rem + 2.4vw, 2.5rem)',
    fontFamily: '"Public Sans", system-ui, sans-serif',
    fontSize: '0.875rem',
    fontWeight: 600,
    '@media (max-width: 640px)': {
      flexDirection: 'column',
      alignItems: 'stretch',
      gap: 0,
    },
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    '@media (max-width: 640px)': {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    },
  },
  auth: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '1rem',
    minWidth: '9rem',
  },
  navLink: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    color: '#0a1730',
    whiteSpace: 'nowrap',
    '&:hover': { color: '#0a1730', textDecoration: 'none', background: '#f4efe3' },
    '&:focus-visible': { outline: '2px solid #1f5fff', outlineOffset: 2 },
  },
  current: {
    color: '#1749cc',
    fontWeight: 700,
    boxShadow: 'inset 0 -2px 0 #1749cc',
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

export const OsaiSiteNav = ({ isLoggedIn, returnTo }: { isLoggedIn: boolean; returnTo: string }) => {
  const classes = useStyles(styles);
  const sites = getOsaiSites();
  return <div className={classes.bar}>
    <div className={classes.inner}>
      <nav className={classes.nav} aria-label="OSAI Defense sites">
        <a className={classes.navLink} href={sites.website}>Website</a>
        <a className={`${classes.navLink} ${classes.current}`} href="/" aria-current="page">Forum &amp; Wiki</a>
        <a className={classes.navLink} href={sites.chat}>{ROCKET_CHAT_LIVE ? "Mattermost" : "Chat"}</a>
        {ROCKET_CHAT_LIVE && <a className={classes.navLink} href={sites.rocket}>Rocket.Chat</a>}
      </nav>
      <div className={classes.auth}>
        {isLoggedIn ? <>
          <a className={classes.navLink} href={osaiAccountHref("account")}>Account</a>
          <a className={classes.navLink} {...osaiAccountLinkProps("signout", returnTo)}>Sign out</a>
        </> : <a data-testid="user-login-button" className={classes.navLink} {...osaiAccountLinkProps("signin", returnTo)}>
          Sign in
        </a>}
      </div>
    </div>
  </div>;
};
