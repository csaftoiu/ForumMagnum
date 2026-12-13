import React, { useEffect, useState } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import SingleColumnSection from '@/components/common/SingleColumnSection';
import { mainSiteUrlSetting } from '@/lib/instanceSettings';

interface Bill {
  number: string
  title: string
  status: string
  url: string
}

const styles = defineStyles('HomeSidebar', (theme: ThemeType) => ({
  // Takes no space in the column; the panel sits in the empty area beside it.
  section: {
    height: 0,
    marginBottom: 0,
  },
  panel: {
    position: 'absolute',
    top: 16,
    left: 'calc(100% + 40px)',
    width: 300,
    fontFamily: theme.palette.fonts.sansSerifStack,
    '@media (max-width: 1279.95px)': {
      display: 'none',
    },
  },
  card: {
    marginBottom: 16,
    padding: 20,
    background: theme.palette.panelBackground.default,
    border: theme.palette.greyBorder('1px', 0.1),
    borderRadius: 14,
    color: theme.palette.text.normal,
  },
  heading: {
    margin: '0 0 8px',
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 20,
    lineHeight: 1.2,
    fontWeight: 600,
  },
  text: {
    margin: '0 0 14px',
    fontSize: 15,
    lineHeight: 1.5,
  },
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 40,
    padding: '0 18px',
    borderRadius: 20,
    background: theme.palette.buttons.alwaysPrimary,
    color: theme.palette.text.alwaysWhite,
    fontSize: 15,
    fontWeight: 600,
    '&:hover': {
      opacity: 0.9,
    },
  },
  bill: {
    display: 'block',
    padding: '12px 0',
    borderTop: theme.palette.greyBorder('1px', 0.1),
    '&:hover $billTitle': {
      color: theme.palette.link.color,
    },
  },
  billNumber: {
    fontSize: 13,
    fontWeight: 700,
    color: theme.palette.link.color,
  },
  billTitle: {
    margin: '2px 0',
    fontSize: 15,
    lineHeight: 1.35,
    fontWeight: 600,
  },
  billStatus: {
    fontSize: 13,
    color: theme.palette.text.dim,
  },
  more: {
    display: 'inline-block',
    marginTop: 8,
    fontSize: 15,
    fontWeight: 600,
    color: theme.palette.link.color,
  },
}));

function useBillsToWatch(feedUrl: string | null): Bill[] {
  const [bills, setBills] = useState<Bill[]>([]);

  useEffect(() => {
    if (!feedUrl) return;
    const controller = new AbortController();
    fetch(feedUrl, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => setBills(Array.isArray(data) ? data : []))
      // The panel just leaves the bills out if the main site can't be reached.
      .catch(() => {});
    return () => controller.abort();
  }, [feedUrl]);

  return bills;
}

export const HomeTakeAction = () => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const mainSiteUrl = mainSiteUrlSetting.get(forumType);
  if (!mainSiteUrl) return null;

  return <div className={classes.card}>
    <h2 className={classes.heading}>Take action</h2>
    <p className={classes.text}>Find your lawmakers and tell them to keep AI open.</p>
    <a href={`${mainSiteUrl}/take-action/find-your-representatives/`} className={classes.button}>Find your representatives</a>
  </div>;
};

/** Beside the posts on wide screens: how to act, and the bills the main site is tracking. */
const HomeSidebar = ({ billsOnly = false }: { billsOnly?: boolean }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  const mainSiteUrl = mainSiteUrlSetting.get(forumType);
  const bills = useBillsToWatch(mainSiteUrl && (billsOnly ? '/api/osai/bills-to-watch' : `${mainSiteUrl}/bills-to-watch.json`));
  if (!mainSiteUrl) return null;

  const billList = bills.length > 0 && <div className={classes.card}>
    <h2 className={classes.heading}>Bills to watch</h2>
    {bills.map((bill) => <a key={bill.url} href={bill.url} className={classes.bill}>
      <div className={classes.billNumber}>{bill.number}</div>
      <div className={classes.billTitle}>{bill.title}</div>
      <div className={classes.billStatus}>{bill.status}</div>
    </a>)}
    <a href={`${mainSiteUrl}/policy-tracker/`} className={classes.more}>See the policy tracker →</a>
  </div>;

  if (billsOnly) return billList;
  return <SingleColumnSection className={classes.section}>
    <aside className={classes.panel}>
      <HomeTakeAction />
      {billList}
    </aside>
  </SingleColumnSection>;
};

export default HomeSidebar;
