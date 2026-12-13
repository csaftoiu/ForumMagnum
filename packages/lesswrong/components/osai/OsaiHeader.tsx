import React, { useContext } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { breakpoints } from '@/lib/breakpoints';
import { mainSiteUrlSetting } from '@/lib/instanceSettings';
import { getAllTagsPath } from '@/lib/pathConstants';
import { Link } from '@/lib/reactRouterWrapper';
import { osaiNavyText } from './osaiColors';
import { OsaiHeaderWordmark } from './OsaiHeaderShell';
import { useLocation } from '@/lib/routeUtil';
import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { osaiAccountLinkProps } from '@/lib/auth/osaiAccountLinks';
import { OsaiSharedAuthContext } from '@/components/layout/OsaiSharedAuth';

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
    minHeight: 44,
    color: theme.palette.text.alwaysWhite,
    '&:hover': {
      opacity: 0.85,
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
  account: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontFamily: theme.palette.fonts.sansSerifStack,
    fontSize: 14,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  signIn: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    padding: '0 6px',
    color: theme.palette.text.alwaysWhite,
  },
  join: {
    display: 'inline-flex',
    alignItems: 'center',
    alignSelf: 'center',
    minHeight: 44,
    marginInlineEnd: 8,
    padding: '0 14px',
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
export const OsaiHeaderBrand = ({ showMainSite = false }: { showMainSite?: boolean }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const mainSiteUrl = mainSiteUrlSetting.get(forumType);

  return <div className={classes.root}>
    <Link to="/" className={classes.brand} aria-label="OSAI Defense Forum & Wiki home">
      <OsaiHeaderWordmark />
    </Link>
    <nav className={classes.links} aria-label="Forum links">
      <Link to="/" className={classes.link}>Forum</Link>
      <Link to={getAllTagsPath()} className={classes.link}>Wiki</Link>
      {mainSiteUrl && <a href={`${mainSiteUrl}/policy-tracker/`} className={classes.link}>Policy tracker</a>}
      {mainSiteUrl && showMainSite && <a href={mainSiteUrl} className={classes.link}>Main site</a>}
    </nav>
  </div>;
};

export const OsaiHeaderGuestControls = () => {
  const classes = useStyles(styles);
  const sharedAuth = useContext(OsaiSharedAuthContext);
  const { forumType } = useForumType();
  const native = zaptoNativeAuthEnabled(forumType);
  const { location: { pathname, search, hash } } = useLocation();
  const returnTo = pathname + search + hash;

  return <div className={classes.account}>
    <a className={classes.signIn} data-testid="user-login-button" {...osaiAccountLinkProps("signin", returnTo, sharedAuth, native)}>Sign in</a>
    <a className={classes.join} {...osaiAccountLinkProps("signup", returnTo, sharedAuth, native)}>Join</a>
  </div>;
};
