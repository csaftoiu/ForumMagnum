import React, { useContext } from 'react';
import { OsaiSharedAuthContext } from './OsaiSharedAuth';
import { OsaiSiteStrip } from "./OsaiSiteStrip";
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
  const sites = getOsaiSites();
  const sharedAuth = useContext(OsaiSharedAuthContext);
  return <OsaiSiteStrip
    website={sharedAuth?.websiteOrigin ?? sites.website}
    mattermost={sharedAuth?.mattermostOrigin ?? sites.chat}
    rocket={ROCKET_CHAT_LIVE ? sharedAuth?.rocketOrigin ?? sites.rocket : undefined}
    authOrigin={sharedAuth?.authOrigin}
    isMember={isLoggedIn}
    account={isLoggedIn ? <>
      <a href={osaiAccountHref("account", undefined, sharedAuth)}>Account</a>
      <a {...osaiAccountLinkProps("signout", returnTo, sharedAuth)}>Sign out</a>
    </> : <a data-testid="user-login-button" {...osaiAccountLinkProps("signin", returnTo, sharedAuth)}>Sign in</a>}
  />;
};
