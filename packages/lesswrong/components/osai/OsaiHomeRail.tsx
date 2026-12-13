import React from 'react';
import TabNavigationMenu from '../common/TabNavigationMenu/TabNavigationMenu';
import HomeSidebar, { HomeTakeAction } from './HomeSidebar';
import styles from './osaiHomeRail.module.css';

export default function OsaiHomeRail({ sidebarHidden, moderationSidebar, children }: {
  sidebarHidden: boolean,
  moderationSidebar: React.ReactNode,
  children: React.ReactNode,
}) {
  return <div className={styles.shell} data-sidebar-hidden={sidebarHidden || undefined}>
    {!sidebarHidden && <aside className={styles.rail}>
      <nav aria-label="Forum navigation">
        <TabNavigationMenu />
      </nav>
      <HomeTakeAction />
    </aside>}
    <div className={styles.content}>
      <div className={styles.feed}>{children}</div>
      <aside className={styles.sidebar}>
        <div className={styles.bills}><HomeSidebar billsOnly /></div>
        {moderationSidebar}
      </aside>
    </div>
  </div>;
}
