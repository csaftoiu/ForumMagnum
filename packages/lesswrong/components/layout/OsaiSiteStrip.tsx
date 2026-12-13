import type { ReactNode } from "react";
import styles from "./osaiSiteStrip.module.css";

export function OsaiSiteStrip({ website, mattermost, rocket, authOrigin, isMember, account }: {
  website: string;
  mattermost: string;
  rocket?: string;
  authOrigin?: string;
  isMember?: boolean;
  account?: ReactNode;
}) {
  return <div className={styles.bar} data-osai-auth-origin={authOrigin}>
    <div className={styles.inner}>
      <nav className={styles.nav} aria-label="OSAI Defense sites">
        <a href={website}>Website</a>
        <a href="/" aria-current="page">Forum &amp; Wiki</a>
        <a href={mattermost}>{rocket ? "Mattermost" : "Chat"}</a>
        {rocket && <a href={rocket}>Rocket.Chat</a>}
      </nav>
      <div className={styles.auth} data-osai-member={isMember || undefined}>{account}</div>
    </div>
  </div>;
}
