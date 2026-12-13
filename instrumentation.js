// @ts-check

function installUnhandledRejectionEventHandler() {
  // Log unhandled promise rejections, eg exceptions escaping from async
  // callbacks. The default node behavior is to silently ignore these exceptions,
  // which is terrible and has led to unnoticed bugs in the past.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    process.on("unhandledRejection", (r) => {
      const { captureException } = require("@sentry/nextjs");
      captureException(r);
      
      //eslint-disable-next-line no-console
      console.log("Unhandled rejection");
      //eslint-disable-next-line no-console
      console.log(r);
      
      if (r.stack) {
        //eslint-disable-next-line no-console
        console.log(r.stack);
      }
    });
  }
}

// OSAI Defense SSO: every 60 s, pull name and active-state changes from the
// chat (see app/api/osai/profile-sync). Goes through this server's own HTTP
// route so it runs with the normal server setup.
function startOsaiProfileSync() {
  const secret = process.env.OSAI_SSO_CLIENT_SECRET;
  if (!secret) {
    throw new Error("OSAI SSO: environment variable OSAI_SSO_CLIENT_SECRET is not set");
  }
  const url = `http://127.0.0.1:${process.env.PORT || 3000}/api/osai/profile-sync`;
  const run = async () => {
    try {
      const response = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
      if (!response.ok) {
        //eslint-disable-next-line no-console
        console.error(`OSAI SSO: profile sync returned HTTP ${response.status}`);
      }
    } catch (e) {
      //eslint-disable-next-line no-console
      console.error(`OSAI SSO: profile sync request failed: ${e && e.message}`);
    }
  };
  setTimeout(run, 15_000);
  setInterval(run, 60_000);
}

export async function register() {
  installUnhandledRejectionEventHandler();

  if (process.env.NODE_ENV !== "production") {
    return;
  }

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');
    process.setSourceMapsEnabled(true);
    const { zaptoNativeAuthEnabled } = await import('./packages/lesswrong/lib/auth/zaptoNativeAuth');
    if (!zaptoNativeAuthEnabled("LessWrong")) startOsaiProfileSync();
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

export const onRequestError = process.env.NODE_ENV === "production"
  ? require('@sentry/nextjs').captureRequestError
  : () => {};
