import React, { useEffect, useRef } from 'react';
import { useForumType } from '@/components/hooks/useForumType';
import { turnstileSiteKeySetting } from '@/lib/instanceSettings';

interface TurnstileApi {
  render: (element: HTMLElement, options: {
    sitekey: string,
    size: "compact",
    appearance: "interaction-only",
    callback: (token: string) => void,
    "expired-callback": () => void,
  }) => string | undefined,
  remove: (widgetId: string) => void,
}

const getTurnstile = () => (window as Window & { turnstile?: TurnstileApi }).turnstile;

let scriptLoad: Promise<void> | null = null;

function loadTurnstile(): Promise<void> {
  scriptLoad ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoad = null;
      script.remove();
      reject(new Error("Could not load Cloudflare Turnstile"));
    };
    document.head.appendChild(script);
  });
  return scriptLoad;
}

/**
 * Cloudflare Turnstile on the sign-up form. Most people never see it: it only
 * appears if Cloudflare wants a click. Each token works once, so after a failed
 * sign-up, change this component's key to get a new one. The server checks the
 * token in server/osai/checkSignupIsHuman.ts.
 */
const SignupHumanCheck = ({ onToken }: {
  onToken: (token: string | null) => void,
}) => {
  const { forumType } = useForumType();
  const siteKey = turnstileSiteKeySetting.get(forumType);
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!siteKey) return;
    let unmounted = false;
    let widgetId: string | undefined;

    loadTurnstile().then(() => {
      if (unmounted || !containerRef.current) return;
      widgetId = getTurnstile()?.render(containerRef.current, {
        sitekey: siteKey,
        size: "compact",
        appearance: "interaction-only",
        callback: (token) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(null),
      });
    }).catch((e) => {
      // eslint-disable-next-line no-console
      console.error(e);
    });

    return () => {
      unmounted = true;
      if (widgetId) getTurnstile()?.remove(widgetId);
    };
  }, [siteKey]);

  return siteKey ? <div ref={containerRef} /> : null;
};

export default SignupHumanCheck;
