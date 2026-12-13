import { OsaiSharedAuthContext } from "../layout/OsaiSharedAuth";
import { zaptoNativeAuthEnabled } from "@/lib/auth/zaptoNativeAuth";
import { osaiAccountHref, osaiAccountLinkProps } from "@/lib/auth/osaiAccountLinks";
import { useLocation } from "@/lib/routeUtil";
import { useForumType } from '@/components/hooks/useForumType';
import React, { MouseEvent, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from '../../lib/reactRouterWrapper';
import { userCanDo, userCanQuickTake, userIsMemberOf } from '../../lib/vulcan-users/permissions';
import { userGetDisplayName, userGetProfileUrl, userCanPost } from '../../lib/collections/users/helpers';

import Button from '@/lib/vendor/@material-ui/core/src/Button';
import EyeIconCrossed from '@/lib/vendor/@material-ui/icons/src/VisibilityOff';
import EyeIcon from '@/lib/vendor/@material-ui/icons/src/Visibility';

import { useCurrentUser } from '../common/withUser';
import { useDialog } from '../common/withDialog'
import { useHover } from '../common/withHover'
import { useOnNavigateOrHide } from '../hooks/useOnNavigateOrHide';
import {afNonMemberDisplayInitialPopup} from "../../lib/alignment-forum/displayAFNonMemberPopups";
import { DisableNoKibitzContext } from '../common/sharedContexts';
import { useAdminToggle } from '../admin/useAdminToggle';
import { isMobile } from '../../lib/utils/isMobile'
import { tagUserHasSufficientKarma } from '../../lib/collections/tags/helpers';
import PopperCard from "../common/PopperCard";
import LWTooltip from "../common/LWTooltip";
import ThemePickerMenu from "../themes/ThemePickerMenu";
import DropdownMenu from "../dropdowns/DropdownMenu";
import DropdownItem from "../dropdowns/DropdownItem";
import DropdownDivider from "../dropdowns/DropdownDivider";
import NewWikiTagMenu from "../tagging/NewWikiTagMenu";
import { isIfAnyoneBuildsItFrontPage } from '../seasonal/styles';
import { isBlackBarTitle } from '../seasonal/petrovDay/petrov-day-story/petrovConsts';

import dynamic from 'next/dynamic';
import { defineStyles } from '@/components/hooks/defineStyles';
import { useStyles } from '@/components/hooks/useStyles';
import { useCookiesWithConsent } from '../hooks/useCookiesWithConsent';
import { HOME_DESIGN_DEFAULT_PUBLIC_ID_COOKIE } from '@/lib/cookies/cookies';
import { adminPowersToggleSetting } from '@/lib/instanceSettings';

const NewDialogueDialog = dynamic(() => import("../posts/NewDialogueDialog"), { ssr: false });
const AFApplicationForm = dynamic(() => import("../alignment-forum/AFApplicationForm"), { ssr: false });

const styles = defineStyles('UsersMenu', (theme: ThemeType) => ({
  root: {
    marginTop: 5,
    wordBreak: 'break-all',
    position: "relative"
  },
  userButtonRoot: {
    // Mui default is 16px, so we're halving it to bring it into line with the
    // rest of the header components
    paddingLeft: 8,
    paddingRight: 8,
  },
  userButtonContents: {
    textTransform: 'none',
    fontSize: '16px',
    fontWeight: 400,
    color: isBlackBarTitle ? theme.palette.text.alwaysWhite : theme.palette.header.text,
    ...isIfAnyoneBuildsItFrontPage({
      color: theme.palette.text.bannerAdOverlay,
    }),
    wordBreak: 'break-word'
  },
  userImageButton: {
    display: 'flex',
    alignItems: 'center',
    columnGap: 4
  },
  arrowIcon: {
    color: theme.palette.grey[600],
    fontSize: 18
  },
  notAMember: {
    marginLeft: 5,
    opacity: 0.9
  },
  icon: {
    color: theme.palette.grey[500]
  },
  deactivatedTooltip: {
    maxWidth: 230
  },
  deactivated: {
    color: theme.palette.grey[600],
    marginLeft: 20
  },
  adminToggleItem: {},
  writeNewTooltip: {
    padding: "0 15px",
    minWidth: 180
  },
  profileHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "4px 0",
    minWidth: 180,
    maxWidth: 220
  },
  profileHeaderInfo: {
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  },
}))

const UsersMenu = () => {
  const { isAF, forumType } = useForumType();
  const classes = useStyles(styles);
  const { location } = useLocation();
  const sharedAuth = useContext(OsaiSharedAuthContext);
  const native = zaptoNativeAuthEnabled(forumType);
  const logoutLink = osaiAccountLinkProps("signout", location.pathname + location.search + location.hash, sharedAuth, native);
  const currentUser = useCurrentUser();
  const {eventHandlers, hover, forceUnHover, anchorEl} = useHover();
  const [openedBy, setOpenedBy] = useState<"touch" | "keyboard" | null>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const menuOpen = openedBy !== null || hover;

  useOnNavigateOrHide(() => setOpenedBy(null));

  useEffect(() => {
    if (openedBy === "keyboard") {
      menuRef.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
    }
  }, [openedBy]);

  useEffect(() => {
    if (!menuOpen) return;

    const dismiss = () => {
      setOpenedBy(null);
      forceUnHover();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (openedBy && target instanceof Node &&
          !triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        dismiss();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        dismiss();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [forceUnHover, menuOpen, openedBy]);
  const {openDialog} = useDialog();
  const {disableNoKibitz, setDisableNoKibitz} = useContext(DisableNoKibitzContext );
  const {toggleOn, toggleOff} = useAdminToggle();
  const [cookies, setCookie, removeCookie] = useCookiesWithConsent([HOME_DESIGN_DEFAULT_PUBLIC_ID_COOKIE]);

  if (!currentUser) return null;
  if (currentUser.usernameUnset) {
    return <div className={classes.root}>
      <Button {...logoutLink} classes={{root: classes.userButtonRoot}}>
        <span className={classes.userButtonContents}>
          {"LOG OUT"}
        </span>
      </Button>
    </div>
  }
  
  const showNewButtons = (!isAF || userCanDo(currentUser, 'posts.alignment.new')) && !currentUser.deleted
  const isAfMember = currentUser.groups && currentUser.groups.includes('alignmentForum')
  const preferredHomeDesignCookie = typeof cookies[HOME_DESIGN_DEFAULT_PUBLIC_ID_COOKIE] === 'string'
    ? cookies[HOME_DESIGN_DEFAULT_PUBLIC_ID_COOKIE]
    : null;
  // By default, we show the user's display name as the menu button.
  let userButtonNode = <span className={classes.userButtonContents}>
    {userGetDisplayName(currentUser, forumType)}
    {currentUser.deleted && <LWTooltip title={<div className={classes.deactivatedTooltip}>
      <div>Your account has been deactivated:</div>
      <ul>
        <li>Your username appears as '[Anonymous]' on comments/posts</li>
        <li>Your profile page is not accessible</li>
      </ul>
    </div>}>
      <span className={classes.deactivated}>[Deactivated]</span>
    </LWTooltip>}
    {isAF && !isAfMember && <span className={classes.notAMember}> (Not a Member) </span>}
  </span>
  
  const menuButtonOnClick = (event: MouseEvent<HTMLElement>) => {
    const keyboard = event.detail === 0;
    const touch = ("pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch") || isMobile();
    if (!keyboard && !touch) return;

    event.preventDefault();
    event.stopPropagation();
    triggerRef.current = event.currentTarget;
    forceUnHover();
    const mode = keyboard ? "keyboard" : "touch";
    setOpenedBy(previous => previous === mode ? null : mode);
  };

  const hasBookmarks = currentUser?.hasAnyBookmarks;

  return (
    <div className={classes.root} {...eventHandlers}>
      <Link to="/account">
        <Button
          classes={{root: classes.userButtonRoot}}
          onClick={menuButtonOnClick}
          onFocus={event => { triggerRef.current = event.currentTarget; }}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          data-testid="users-menu"
        >
          {userButtonNode}
        </Button>
      </Link>
      <PopperCard
        open={menuOpen}
        anchorEl={openedBy ? triggerRef.current : anchorEl}
        placement="bottom-start"
      >
        <DropdownMenu>
          <div
            id={menuId}
            ref={menuRef}
            onClick={() => {
              setOpenedBy(null);
              forceUnHover();
            }}
          >
            <div onClick={(ev) => {
              if (afNonMemberDisplayInitialPopup(currentUser, openDialog, forumType)) {
                ev.preventDefault()
              }
            }}>
              {/*
                * Creating Quick Takes is currently disabled for unreviewed users
                * as there's issues with the new quick takes entry for such users.
                * Long-term, we should fix these issues and reenable this option.
                */}
              {(showNewButtons && userCanQuickTake(currentUser)) ? <DropdownItem
                title="New Quick Take"
                to="/quicktakes"
              /> : null}

              {userCanPost(currentUser) ? <DropdownItem
                title="New Post"
                to="/newPost"
              /> : null}

              {tagUserHasSufficientKarma(currentUser, "new", forumType) ? (
                <NewWikiTagMenu>
                  <DropdownItem
                    title={`New Wikitag`}
                  />
                </NewWikiTagMenu>
              ) : null}

              {userCanPost(currentUser) ? <DropdownItem
                title="New Event"
                to="/newPost?eventForm=true"
              /> : null}
            </div>

            <DropdownDivider />

            {isAF && !isAfMember &&
              <DropdownItem
                title={"Apply for Membership"}
                onClick={() => {
                  openDialog({
                    name: "AFApplicationForm",
                    contents: ({onClose}) => <AFApplicationForm onClose={onClose}/>
                  })
                }}
              />
            }
            {currentUser.noKibitz &&
              <DropdownItem
                title={disableNoKibitz
                  ? "Hide Names"
                  : "Reveal Names"
                }
                onClick={() => setDisableNoKibitz(!disableNoKibitz)}
                icon={() => disableNoKibitz
                  ? <EyeIcon className={classes.icon} />
                  : <EyeIconCrossed className={classes.icon} />
                }
              />
            }

            {!currentUser.deleted && <DropdownItem
              title={"User Profile"}
              to={userGetProfileUrl(currentUser)}
              icon="User"
              iconClassName={classes.icon}
            />}
            <DropdownItem
              title={"My Drafts"}
              to="/drafts"
              icon="Edit"
              iconClassName={classes.icon}
            />
            <DropdownItem
              title={"Private Messages"}
              to="/inbox"
              icon="Email"
              iconClassName={classes.icon}
            />
            <ThemePickerMenu>
              <DropdownItem
                title="Theme"
                onClick={(ev) => {
                  if (isMobile()) {
                    ev.stopPropagation();
                  }
                }}
                icon="Puzzle"
                iconClassName={classes.icon}
              />
            </ThemePickerMenu>
            {hasBookmarks &&<DropdownItem
              title={"Saved & Read"}
              to="/bookmarks"
              icon={"Bookmarks"}
              iconClassName={classes.icon}
            />}
            <DropdownItem
              title="Account Settings"
              to="/account?tab=settings-account"
              icon="Settings"
              iconClassName={classes.icon}
            />
            {!native && <DropdownItem
              title="Name & OSAI account"
              to={osaiAccountHref("account", undefined, sharedAuth)}
              rawLink
            />}

            {currentUser.isAdmin && <DropdownItem
              title="Admin pages"
              to="/admin"
            />}

            {/*
              If you're an admin, you can disable your admin + moderator
              powers and take them back.
            */}
            {currentUser.isAdmin && adminPowersToggleSetting.get(forumType) && <div className={classes.adminToggleItem}>
              <DropdownItem
                title={"Disable Admin Powers"}
                onClick={toggleOff}
              />
            </div>}
            {!currentUser.isAdmin && userIsMemberOf(currentUser, "realAdmins") && <div className={classes.adminToggleItem}>
              <DropdownItem
                title={"Re-enable Admin Powers"}
                onClick={toggleOn}
              />
            </div>}

            <DropdownDivider />

            <DropdownItem
              title={"Log Out"}
              to={logoutLink.href}
              data-osai-account={native ? undefined : "signout"}
              rawLink
            />
          </div>
        </DropdownMenu>
      </PopperCard>
    </div>
  );
}

export default UsersMenu;
