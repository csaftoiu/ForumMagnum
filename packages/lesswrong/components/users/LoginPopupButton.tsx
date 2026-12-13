import React from 'react';
import { useCurrentUser } from '../common/withUser';
import { osaiAccountLinkProps } from "@/lib/auth/osaiAccountLinks";
import { useLocation } from "@/lib/routeUtil";
import LWTooltip from "../common/LWTooltip";
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';

const styles = defineStyles('LoginPopupButton', (theme: ThemeType) => ({
  root: {
    ...theme.typography.body2,
    color: theme.palette.primary.main,
  },
}));

const LoginPopupButton = ({children, title, className}: {
  children: React.ReactNode,
  title?: string,
  className?: string
}) => {
  const classes = useStyles(styles);
  const currentUser = useCurrentUser();
  const { location } = useLocation();
  if (currentUser) return null;

  return (
    <LWTooltip title={title}>
      <a className={className ?? classes.root}
        {...osaiAccountLinkProps("signin", location.pathname + location.search)}
      >
        {children}
      </a>
    </LWTooltip>
  );
}

export default LoginPopupButton;


