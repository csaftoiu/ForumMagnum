import React, { useContext, useEffect } from 'react';
import classNames from 'classnames';
import type { ToCData } from '../../../lib/tableOfContents';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { Drawer } from '@/components/material-ui/Drawer'
import TableOfContentsList from "../../posts/TableOfContents/TableOfContentsList";
import TabNavigationMenu from "./TabNavigationMenu";
import { useOsaiHomeRail } from "../../osai/useOsaiHomeRail";
import railStyles from "../../osai/osaiHomeRail.module.css";
import TabNavigationMenuCompressed from "./TabNavigationMenuCompressed";
import { useForumType } from '@/components/hooks/useForumType';
import { getOsaiSites } from '@/components/layout/OsaiSiteBrand';
import { OsaiSharedAuthContext } from '@/components/layout/OsaiSharedAuth';
import { breakpoints } from "@/lib/breakpoints";

const styles = defineStyles("NavigationDrawer", (theme: ThemeType) => ({
  paperWithoutToC: {
    width: 280,
    overflowY: "auto"
  },
  paperWithToC: {
    width: 280,
    [breakpoints.down('sm')]: {
      width: 300
    },
    overflow:"hidden",
  },
  contents: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
  },
  actions: {
    display: "flex",
    paddingInline: 12,
    flexShrink: 0,
    gap: 8,
    "& button": {
      minHeight: 44,
      border: 0,
      background: "transparent",
      cursor: "pointer",
      color: theme.palette.text.normal,
      font: "inherit",
    },
  },
  sidebarToggle: {
    [breakpoints.down('sm')]: {
      display: "none",
    },
  },
  siteLinks: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    paddingInline: 12,
    flexShrink: 0,
    borderBottom: theme.palette.border.faint,
    "& a": {
      display: "flex",
      alignItems: "center",
      minHeight: 44,
      paddingInline: 8,
      color: theme.palette.text.normal,
      textDecoration: "none",
      "&:hover, &:focus-visible": { textDecoration: "underline" },
      '&[aria-current="true"]': { fontWeight: 700 },
    },
  },
  panels: {
    position: "relative",
    flexGrow: 1,
    minHeight: 0,
  },
  drawerNavigationMenuUncompressed: {
    left:0,
    width:260,
    paddingBottom: 20,
  },
  hideOnMobile: {
    [breakpoints.down('sm')]: {
      display:"none"
    }
  },
  drawerNavigationMenuCompressed: {
    width:55,
    backgroundColor: theme.palette.grey[100],
    paddingTop: 16,
    paddingBottom: 8,
    borderRight: theme.palette.border.faint,
    height:"100%",
    overflowY: "auto",
    color: theme.palette.grey[600],
    [breakpoints.up('md')]: {
      display:"none"
    }
  },
  tableOfContents: {
    padding: "16px 0 16px 16px",
    position:"absolute",
    top: 0,
    overflowY:"auto",
    left:55,
    maxWidth: 247,
    height:"100%",
    [breakpoints.up('md')]: {
      display: "none"
    }
  },
}))

const NavigationDrawer = ({id, open, handleClose, toc, sidebarToggle}: {
  id: string,
  open: boolean,
  handleClose: () => void,
  toc: ToCData|null,
  sidebarToggle?: { hidden: boolean, toggle: () => void },
}) => {
  const classes = useStyles(styles);
  const showToc = !!toc?.sections;
  const osaiRail = useOsaiHomeRail();
  const { forumType } = useForumType();
  const sites = getOsaiSites();
  const sharedAuth = useContext(OsaiSharedAuthContext);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  return <Drawer
    open={open}
    onClose={handleClose}
    paperClassName={classNames(showToc ? classes.paperWithToC : classes.paperWithoutToC, osaiRail && railStyles.drawer)}
  >
    <div id={id} className={classes.contents} inert={!open}>
      <div className={classes.actions}>
        <button type="button" autoFocus onClick={handleClose}>Close menu</button>
        {sidebarToggle && <button type="button" className={classes.sidebarToggle} onClick={sidebarToggle.toggle}>
          {sidebarToggle.hidden ? "Show sidebar" : "Hide sidebar"}
        </button>}
      </div>
      {forumType === 'LessWrong' && <nav aria-label="OSAI Defense sites" className={classes.siteLinks}>
        <a href={sharedAuth?.websiteOrigin ?? sites.website}>Website</a>
        <a href="/" aria-current="true">Forum &amp; Wiki</a>
        <a href={sharedAuth?.mattermostOrigin ?? sites.chat}>Mattermost</a>
        <a href={sharedAuth?.rocketOrigin ?? sites.rocket}>Rocket.Chat</a>
      </nav>}
      <div className={classes.panels}>
        <div className={classNames(
          classes.drawerNavigationMenuUncompressed,
          {[classes.hideOnMobile]: showToc}
        )}>
          <TabNavigationMenu inDrawer onClickSection={handleClose} />
        </div>
        {toc?.sections && <>
          <div className={classes.drawerNavigationMenuCompressed}>
            <TabNavigationMenuCompressed onClickSection={handleClose}/>
          </div>
          <div className={classes.tableOfContents}>
            <TableOfContentsList
              tocSections={toc.sections}
              title={null}
              onClickSection={handleClose}
            />
          </div>
        </>}
      </div>
    </div>
  </Drawer>;
};

export default NavigationDrawer;
