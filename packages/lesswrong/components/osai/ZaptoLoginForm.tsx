"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { gql } from '@/lib/generated/gql-codegen';
import { zaptoAccountHref } from '@/lib/auth/osaiAccountLinks';
import { useCurrentUser } from '../common/withUser';
import { defineStyles, useStyles } from '../hooks/useStyles';
import LoginFormHeading from './LoginFormHeading';
import LoginLayout from './LoginLayout';
import SignupHumanCheck from './SignupHumanCheck';

const styles = defineStyles('ZaptoLoginForm', theme => ({
  input: {
    width: '100%',
    color: theme.palette.text.normal,
    background: theme.palette.panelBackground.default,
  },
  submit: {
    width: '100%',
    color: theme.palette.text.alwaysWhite,
    background: theme.palette.buttons.alwaysPrimary,
    cursor: 'pointer',
    '&:disabled': {
      opacity: 0.6,
      cursor: 'wait',
    },
  },
  error: {
    color: theme.palette.error.main,
  },
  options: {
    margin: '12px 0 0',
  },
}));

const LoginMutation = gql(`
    mutation login($username: String, $password: String) {
      login(username: $username, password: $password) {
        token
      }
    }
  `);

const SignupMutation = gql(`
    mutation signup($email: String, $username: String, $password: String, $subscribeToCurated: Boolean, $reCaptchaToken: String, $abTestKey: String) {
      signup(email: $email, username: $username, password: $password, subscribeToCurated: $subscribeToCurated, reCaptchaToken: $reCaptchaToken, abTestKey: $abTestKey) {
        token
      }
    }
  `);

export default function ZaptoLoginForm({ signup, returnTo }: { signup: boolean, returnTo: string }) {
  const classes = useStyles(styles);
  const currentUser = useCurrentUser();
  const [login] = useMutation(LoginMutation, { context: { nonStreaming: true } });
  const [register] = useMutation(SignupMutation, { context: { nonStreaming: true } });
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const challenge = useRef<string | null>(null);
  const [challengeVersion, resetChallenge] = useState(0);

  useEffect(() => {
    if (currentUser) window.location.replace(returnTo);
  }, [currentUser, returnTo]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username') ?? '').trim();
    const password = String(data.get('password') ?? '');

    submittingRef.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      const token = signup
        ? (await register({
            variables: {
              email: String(data.get('email') ?? ''),
              username,
              password,
              subscribeToCurated: false,
              reCaptchaToken: challenge.current,
            },
          })).data?.signup?.token
        : (await login({ variables: { username, password } })).data?.login?.token;
      if (!token) throw new Error('Sign-in did not complete. Please try again.');
      window.location.replace(returnTo);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Sign-in did not complete. Please try again.');
      if (signup) {
        challenge.current = null;
        resetChallenge(version => version + 1);
      }
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (currentUser) return null;
  return <LoginLayout>
    <LoginFormHeading action={signup ? 'signup' : 'login'} />
    <form method="post" onSubmit={submit}>
      {signup && <input className={classes.input} name="email" type="email" autoComplete="email" aria-label="Email" placeholder="Email" required />}
      <input className={classes.input} name="username" type="text" autoComplete="username"
        aria-label={signup ? 'Username' : 'Username or email'}
        placeholder={signup ? 'Username' : 'Username or email'} required />
      <input className={classes.input} name="password" type="password"
        autoComplete={signup ? 'new-password' : 'current-password'}
        aria-label="Password" placeholder="Password" required />
      {signup && <SignupHumanCheck key={challengeVersion} onToken={token => { challenge.current = token; }} />}
      {error && <p className={classes.error} role="alert">{error}</p>}
      <input className={classes.submit} type="submit" disabled={submitting} value={signup ? 'Create account' : 'Sign in'} />
    </form>
    <p className={classes.options}>
      <a href={zaptoAccountHref(signup ? 'signin' : 'signup', returnTo)}>{signup ? 'Already have an account? Sign in' : 'Create an account'}</a>
    </p>
  </LoginLayout>;
}
