import React from 'react';
import { useLocation } from '../../lib/routeUtil';
import { defineStyles, useStyles } from '../hooks/useStyles.tsx';

/** Forum links into the shared OSAI Defense account (the chat owns sign-in). */
export function osaiAccountHref(to: "signin" | "signup" | "signout" | "account", returnTo?: string) {
  const params = new URLSearchParams({ to });
  if (returnTo) params.set("return", returnTo);
  return `/auth/osai/go?${params.toString()}`;
}

/**
 * Link props that send the user to the chat for `to` and back to this exact
 * page. The server render cannot know the #hash, so the href is refreshed from
 * window.location at click time.
 */
export function osaiAccountLinkProps(to: "signin" | "signup", fallbackReturn: string) {
  return {
    href: osaiAccountHref(to, fallbackReturn),
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      const { pathname, search, hash } = window.location;
      e.currentTarget.href = osaiAccountHref(to, `${pathname}${search}${hash}`);
    },
  };
}

const styles = defineStyles('LoginForm', (theme: ThemeType) => ({
  root: {
    padding: 20,
    width: 300,
    fontFamily: theme.typography.fontFamily,
    color: theme.palette.text.normal,
  },
  intro: {
    fontSize: 15,
    lineHeight: 1.45,
    marginTop: 0,
    marginBottom: 16,
  },
  primary: {
    display: 'block',
    textAlign: 'center',
    background: theme.palette.primary.main,
    color: `${theme.palette.buttons.primaryDarkText} !important`,
    fontWeight: 600,
    fontSize: 15,
    padding: '10px 14px',
    borderRadius: 6,
    marginBottom: 10,
    '&:hover': { opacity: 0.9 },
  },
  secondary: {
    display: 'block',
    textAlign: 'center',
    border: `1px solid ${theme.palette.primary.main}`,
    color: `${theme.palette.primary.main} !important`,
    fontWeight: 600,
    fontSize: 15,
    padding: '9px 14px',
    borderRadius: 6,
  },
  note: {
    fontSize: 13,
    marginTop: 14,
    color: theme.palette.text.dim,
  },
}));

const LoginForm = ({ returnTo }: {
  startingState?: "login" | "signup" | "pwReset",
  returnTo?: string,
  autoFocus?: boolean,
}) => {
  const classes = useStyles(styles);
  const { location } = useLocation();
  const back = returnTo ?? `${location.pathname}${location.search}`;

  return <div className={classes.root}>
    <p className={classes.intro}>
      One OSAI Defense account works on the website, the forum &amp; wiki and the chat.
    </p>
    <a className={classes.primary} {...(returnTo ? { href: osaiAccountHref("signin", returnTo) } : osaiAccountLinkProps("signin", back))}>Sign in</a>
    <a className={classes.secondary} {...(returnTo ? { href: osaiAccountHref("signup", returnTo) } : osaiAccountLinkProps("signup", back))}>Create account</a>
    <div className={classes.note}>Reading never needs an account.</div>
  </div>;
}

export default LoginForm;
