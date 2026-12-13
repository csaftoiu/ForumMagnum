import React from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { homeIntroSetting } from '@/lib/instanceSettings';

const styles = defineStyles('LoginFormHeading', (theme: ThemeType) => ({
  title: {
    margin: 0,
    fontFamily: theme.palette.fonts.headerStack,
    fontSize: 24,
    lineHeight: 1.2,
    fontWeight: 600,
  },
  text: {
    margin: '6px 0 0',
    fontSize: 14,
    lineHeight: 1.4,
    color: theme.palette.text.dim,
  },
  spacer: {
    height: 16,
  },
}));

const headings = {
  login: { title: 'Log in', text: null },
  signup: { title: 'Create your account', text: 'It\'s free. Your username is public.' },
  pwReset: { title: 'Reset your password', text: 'We\'ll email you a link.' },
};

/** Says which form this is. Shown on sites that introduce themselves to newcomers. */
const LoginFormHeading = ({ action }: { action: keyof typeof headings }) => {
  const classes = useStyles(styles);
  const { forumType } = useForumType();
  if (!homeIntroSetting.get(forumType)) return null;
  const { title, text } = headings[action];

  return <>
    <h1 className={classes.title}>{title}</h1>
    {text && <p className={classes.text}>{text}</p>}
    <div className={classes.spacer} />
  </>;
};

export default LoginFormHeading;
