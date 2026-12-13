import React, { useContext } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useCurrentUser } from '@/components/common/withUser';
import SingleColumnSection from '@/components/common/SingleColumnSection';
import { homeIntroSetting } from '@/lib/instanceSettings';
import { useLocation } from '@/lib/routeUtil';
import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { osaiAccountLinkProps } from '@/lib/auth/osaiAccountLinks';
import { OsaiSharedAuthContext } from '@/components/layout/OsaiSharedAuth';
import { breakpoints } from '@/lib/breakpoints';
import { osaiNavy, osaiNavyAccent, osaiNavyText } from './osaiColors';
import OsaiLogo from './OsaiLogo';

const styles = defineStyles('HomeIntro', (theme: ThemeType) => ({
  root: {
    position: 'relative',
    overflow: 'hidden',
    padding: '36px 36px 32px',
    marginTop: 16,
    borderRadius: 18,
    background: `radial-gradient(30rem 18rem at 100% 0%, rgba(31,95,255,0.5), transparent 70%), ${osaiNavy}`,
    fontFamily: theme.palette.fonts.sansSerifStack,
    color: osaiNavyText,
    [breakpoints.down('xs')]: {
      padding: '28px 22px 22px',
    },
  },
  ring: {
    position: 'absolute',
    right: -50,
    bottom: -70,
    color: theme.palette.text.alwaysWhite,
    opacity: 0.16,
    [breakpoints.down('xs')]: {
      display: 'none',
    },
  },
  content: {
    position: 'relative',
    maxWidth: 480,
  },
  title: {
    margin: 0,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 42,
    lineHeight: 1.05,
    letterSpacing: '-0.02em',
    fontWeight: 600,
    color: theme.palette.text.alwaysWhite,
    [breakpoints.down('xs')]: {
      fontSize: 34,
    },
  },
  text: {
    margin: '14px 0 22px',
    textWrap: 'balance',
    fontSize: 17,
    lineHeight: 1.5,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '8px 20px',
    fontSize: 15,
    fontWeight: 600,
  },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    padding: '0 20px',
    borderRadius: 22,
    background: theme.palette.buttons.alwaysPrimary,
    color: theme.palette.text.alwaysWhite,
    '&:hover': {
      opacity: 0.9,
    },
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    minHeight: 44,
    color: osaiNavyAccent,
  },
}));

/** Tells signed-out visitors what the site is and how to join. */
const HomeIntro = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const currentUser = useCurrentUser();
  const sharedAuth = useContext(OsaiSharedAuthContext);
  const { location: { pathname, search, hash } } = useLocation();
  const intro = homeIntroSetting.get(forumType);
  if (!intro || currentUser) return null;

  return <SingleColumnSection>
    <div className={classes.root}>
      <OsaiLogo size={280} className={classes.ring} />
      <div className={classes.content}>
        <h1 className={classes.title}>{intro.title}</h1>
        <p className={classes.text}>{intro.text}</p>
        <div className={classes.actions}>
          <a {...osaiAccountLinkProps("signup", pathname + search + hash, sharedAuth, zaptoNativeAuthEnabled(forumType))} className={classes.button}>Create an account</a>
          <a href={intro.aboutUrl} className={classes.link}>{intro.aboutLabel}</a>
        </div>
      </div>
    </div>
  </SingleColumnSection>;
};

export default HomeIntro;
