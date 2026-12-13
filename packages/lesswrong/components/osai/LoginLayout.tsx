import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { breakpoints } from '@/lib/breakpoints';
import { siteThemeSetting } from '@/lib/instanceSettings';
import { osaiNavy, osaiNavyAccent, osaiNavyText } from './osaiColors';
import OpenNetwork from './OpenNetwork';

const fullHeight = 'calc(100vh - var(--header-height))';

const styles = defineStyles('LoginLayout', (theme: ThemeType) => ({
  root: {
    display: 'flex',
    alignItems: 'stretch',
    flexShrink: 0,
    width: '100%',
    minHeight: fullHeight,
    // Cancels the page padding (see RouteRootClient), so the panel meets the header.
    marginTop: -theme.spacing.mainLayoutPaddingTop,
    background: theme.palette.background.default,
    fontFamily: theme.palette.fonts.sansSerifStack,
    [breakpoints.down('sm')]: {
      display: 'block',
      width: 'calc(100% + 16px)',
      margin: '-10px -8px 0',
    },
  },
  panel: {
    position: 'relative',
    overflow: 'hidden',
    flex: '1 1 52%',
    display: 'flex',
    alignItems: 'center',
    padding: '56px 64px',
    background: `radial-gradient(44rem 30rem at 100% 0%, rgba(31,95,255,0.5), transparent 70%), ${osaiNavy}`,
    color: osaiNavyText,
    [breakpoints.down('sm')]: {
      display: 'block',
      padding: '28px 24px 84px',
    },
  },
  network: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    // Fades out behind the words.
    maskImage: 'linear-gradient(100deg, rgba(0,0,0,0.12) 45%, #000 85%)',
    [breakpoints.down('sm')]: {
      maskImage: 'linear-gradient(90deg, #000, rgba(0,0,0,0.12) 25%, rgba(0,0,0,0.12) 75%, #000)',
    },
  },
  content: {
    position: 'relative',
    maxWidth: 480,
    [breakpoints.down('sm')]: {
      margin: '0 auto',
    },
  },
  title: {
    margin: 0,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 54,
    lineHeight: 1.04,
    letterSpacing: '-0.02em',
    fontWeight: 600,
    textWrap: 'balance',
    color: theme.palette.text.alwaysWhite,
    '& em': {
      color: osaiNavyAccent,
    },
    [breakpoints.down('sm')]: {
      fontSize: 34,
      textAlign: 'center',
    },
  },
  reasons: {
    margin: '36px 0 0',
    padding: 0,
    listStyle: 'none',
    [breakpoints.down('sm')]: {
      display: 'none',
    },
  },
  reason: {
    position: 'relative',
    margin: '0 0 20px',
    paddingLeft: 30,
    fontSize: 16,
    lineHeight: 1.5,
    '&::before': {
      content: '""',
      position: 'absolute',
      top: 7,
      left: 2,
      width: 10,
      height: 10,
      borderRadius: '50%',
      background: osaiNavyAccent,
      boxShadow: '0 0 0 5px rgba(143,176,255,0.18)',
    },
  },
  reasonTitle: {
    display: 'block',
    fontSize: 17,
    fontWeight: 700,
    color: theme.palette.text.alwaysWhite,
  },
  main: {
    flex: '1 1 48%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 24px',
    [breakpoints.down('sm')]: {
      position: 'relative',
      marginTop: -56,
      padding: '0 16px 40px',
    },
  },
  // Dresses up LoginForm from out here, so the form itself stays close to upstream.
  card: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 440,
    padding: 36,
    borderRadius: 18,
    border: theme.palette.greyBorder('1px', 0.1),
    background: theme.palette.panelBackground.default,
    boxShadow: '0 24px 60px -28px rgba(10,23,48,0.35)',
    [breakpoints.down('xs')]: {
      padding: '28px 22px',
    },
    '& form': {
      width: '100%',
      padding: 0,
    },
    '& h1': {
      fontFamily: theme.palette.fonts.headerStack,
      fontSize: 32,
      color: theme.palette.text.normal,
    },
    '& h1 + p': {
      fontSize: 16,
    },
    '& input[type="email"], & input[type="text"], & input[type="password"]': {
      boxSizing: 'border-box',
      height: 50,
      marginBottom: 12,
      padding: '0 16px',
      border: theme.palette.greyBorder('1px', 0.25),
      borderRadius: 10,
      // 16px or more keeps iPhones from zooming in on the field.
      fontSize: 16,
      fontFamily: theme.palette.fonts.sansSerifStack,
      '&:focus': {
        outline: 'none',
        borderColor: theme.palette.primary.main,
        boxShadow: `0 0 0 3px ${theme.palette.background.primaryTranslucent}`,
      },
    },
    '& input[type="submit"]': {
      height: 50,
      margin: '12px 0 8px',
      border: 'none',
      borderRadius: 25,
      fontFamily: theme.palette.fonts.sansSerifStack,
      fontSize: 17,
      fontWeight: 700,
      textTransform: 'none',
      '&:hover': {
        opacity: 0.9,
      },
      '&:focus-visible': {
        outline: `3px solid ${theme.palette.primary.light}`,
        outlineOffset: 2,
      },
    },
    '& button': {
      fontSize: 15,
      fontWeight: 600,
      color: theme.palette.link.color,
    },
  },
}));

/** The log in and sign up page: why to join on one side, the form on the other. */
const LoginLayout = ({ children }: { children: React.ReactNode }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  if (siteThemeSetting.get(forumType) !== 'osai') return <>{children}</>;

  return <div className={classes.root}>
    <div className={classes.panel}>
      <OpenNetwork className={classes.network} />
      <div className={classes.content}>
        <h2 className={classes.title}>Have your say on <em>open models</em></h2>
        <ul className={classes.reasons}>
          <li className={classes.reason}>
            <span className={classes.reasonTitle}>Join the conversation</span>
            <span>Ask questions, share what you know and vote on the best ideas.</span>
          </li>
          <li className={classes.reason}>
            <span className={classes.reasonTitle}>Follow the bills</span>
            <span>Talk through what Congress and the states are planning, with links to the real text.</span>
          </li>
          <li className={classes.reason}>
            <span className={classes.reasonTitle}>Help write the wiki</span>
            <span>Turn what we learn into pages anyone can use.</span>
          </li>
        </ul>
      </div>
    </div>
    <div className={classes.main}>
      <div className={classes.card}>{children}</div>
    </div>
  </div>;
};

export default LoginLayout;
