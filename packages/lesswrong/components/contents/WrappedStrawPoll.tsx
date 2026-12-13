import React from 'react';
import { useLocation } from '../../lib/routeUtil';
import { useCurrentUser } from '@/components/common/withUser';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { osaiAccountLinkProps } from "@/lib/auth/osaiAccountLinks";

const styles = defineStyles("WrappedStrawPoll", (theme: ThemeType) => ({
  loginRequired: {
    border: theme.palette.border.faint,
    borderRadius: "4px",
    padding: "16px",
    position: "relative"
  },
  yellowBar: {
    backgroundColor: theme.palette.panelBackground.strawpoll,
    height: "4px",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0
  },
  heading: {
    marginTop: "0px !important"
  },
  text: {
    marginBottom: 0
  }
}));

export const WrappedStrawPoll = ({children}: {
  children: React.ReactNode
}) => {
  const currentUser = useCurrentUser();
  const { location } = useLocation();
  const classes = useStyles(styles);


  if (currentUser) {
    return <>{children}</>
  } else {
    return <div className={classes.loginRequired}>
      <div className={classes.yellowBar} />
      <h3 className={classes.heading}>This poll is hidden</h3>
      <p className={classes.text}>
        Please <a {...osaiAccountLinkProps("signin", location.pathname + location.search)}>log in</a> to vote in this poll.
      </p>
    </div>
  }
}
