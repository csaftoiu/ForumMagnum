import React from 'react';
import { useLocation } from '../../lib/routeUtil';
import { defineStyles, useStyles } from '../hooks/useStyles';
import { osaiAccountLinkProps } from './LoginForm';

const styles = defineStyles('UsersAccountMenu', (theme: ThemeType) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  userButton: {
    fontFamily: theme.typography.fontFamily,
    fontSize: '14px',
    fontWeight: 600,
    padding: '6px 10px',
    borderRadius: 6,
    color: theme.palette.header.text,
    whiteSpace: 'nowrap',
  },
  signUp: {
    background: theme.palette.primary.main,
    color: `${theme.palette.buttons.primaryDarkText} !important`,
  },
}));

/** Header links for visitors: sign in or create the shared OSAI Defense account. */
export const LWUsersAccountMenu = () => {
  const classes = useStyles(styles);
  const { location } = useLocation();
  const back = `${location.pathname}${location.search}`;
  return (
    <div className={classes.root}>
      <a data-testid="user-login-button" className={classes.userButton} {...osaiAccountLinkProps("signin", back)}>
        Sign in
      </a>
      <a data-testid="user-signup-button" className={`${classes.userButton} ${classes.signUp}`} {...osaiAccountLinkProps("signup", back)}>
        Create account
      </a>
    </div>
  );
}
