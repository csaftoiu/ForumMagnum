import React, { useContext } from 'react';
import { OsaiSharedAuthContext } from '../layout/OsaiSharedAuth';
import { useLocation } from '../../lib/routeUtil';
import { defineStyles, useStyles } from '../hooks/useStyles.tsx';

import { osaiAccountHref, osaiAccountLinkProps } from "@/lib/auth/osaiAccountLinks";

const styles = defineStyles('LoginForm', (theme: ThemeType) => ({
  root: {
    padding: 20,
    width: 300,
    fontFamily: theme.typography.fontFamily,
    color: theme.palette.text.normal,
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
}));

const LoginForm = ({ returnTo }: {
  startingState?: "login" | "signup" | "pwReset",
  returnTo?: string,
  autoFocus?: boolean,
}) => {
  const classes = useStyles(styles);
  const sharedAuth = useContext(OsaiSharedAuthContext);
  const { location } = useLocation();
  const back = returnTo ?? `${location.pathname}${location.search}`;

  return <div className={classes.root}>
    <a className={classes.primary} {...(returnTo ? { href: osaiAccountHref("signin", returnTo, sharedAuth) } : osaiAccountLinkProps("signin", back, sharedAuth))}>Sign in</a>
  </div>;
}

export default LoginForm;
