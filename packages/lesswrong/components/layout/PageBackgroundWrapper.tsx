"use client";
import React from 'react';
import classNames from 'classnames';
import { usePrerenderablePathname } from '../next/usePrerenderablePathname';
import { routeHasWhiteBackground, routeHasCreamBackground } from '@/lib/routeChecks/routeBackgroundColors';
import { isClient } from '@/lib/executionEnvironment';
import "./pageBackground.css";

const themeSelectorScript = `
(function _addThemeClass() {
  let themeName="default";
  try {
    const getCookie = (name) => {
      const cookie = document.cookie.split(';').filter(c=>c.trim().startsWith(name+"="))[0];
      if (cookie) {
        return decodeURIComponent(cookie.split("=")[1]);
      }
    }
    const themeOptions = getCookie("theme")
    themeName = themeOptions ? JSON.parse(themeOptions).name : "default";
  } catch {
  }
  document.body.classList.add("theme-"+themeName);
})()`;

// OSAI Defense sign-in links (a[data-osai-account]) return to this exact page.
// The server cannot see the #hash, so it is added at click time. Inline so it
// works before React hydrates.
const osaiAccountReturnScript = `
(function () {
  function fix(e) {
    var a = e.target && e.target.closest && e.target.closest("a[data-osai-account]");
    if (!a) return;
    var u = new URL(a.href);
    var live = location.pathname + location.search + location.hash;
    var authOrigin = document.querySelector("[data-osai-auth-origin]")?.dataset.osaiAuthOrigin;
    var action = a.dataset.osaiAccount;
    if (u.origin === location.origin && u.pathname === "/login") {
      u.searchParams.set("returnTo", live);
    } else if (authOrigin && (action === "signin" || action === "signup" || action === "signout")) {
      u = new URL("/sso/" + action, authOrigin);
      var dest = new URL(location.href);
      if (action !== "signout") {
        var entry = new URL("/auth/osai/login", location.origin);
        entry.searchParams.set("return", dest.href);
        dest = entry;
      }
      u.searchParams.set("return", dest.href);
    } else {
      u.searchParams.set("return", live);
    }
    a.href = u.href;
  }
  document.addEventListener("click", fix, true);
  document.addEventListener("auxclick", fix, true);
  document.addEventListener("contextmenu", fix, true);
})()`;

function getThemeClassnameFromCookie() {
  let themeName="default";
  try {
    const getCookie = (name: string) => {
      const cookie = document.cookie.split(';').filter(c=>c.trim().startsWith(name+"="))[0];
      if (cookie) {
        return decodeURIComponent(cookie.split("=")[1]);
      }
    }
    const themeOptions = getCookie("theme")
    themeName = themeOptions ? JSON.parse(themeOptions).name : "default";
  } catch(e) {
    // eslint-disable-next-line no-console
    console.error(`Error seting theme from cookie: ${e}`);
  }
  return "theme-"+themeName;
}

export function BodyWithBackgroundColor({children}: {
  children: React.ReactNode
}) {
  const pathname = usePrerenderablePathname();
  const isCreamBackground = routeHasCreamBackground(pathname);
  const isWhiteBackground = !isCreamBackground && routeHasWhiteBackground(pathname);
  const isGreyBackground = !isCreamBackground && !isWhiteBackground;
  const themeClassname = isClient && getThemeClassnameFromCookie();
  
  return <body suppressHydrationWarning className={classNames(
    isWhiteBackground && "whiteBackground",
    isGreyBackground && "greyBackground",
    isCreamBackground && "creamBackground",
    themeClassname,
  )}>
    <script>{themeSelectorScript}</script>
    <script>{osaiAccountReturnScript}</script>
    {children}
    
    {/*
      Chrome has a special case where, if the page doesn't "contain visible
      text", it won't paint a frame. This winds up delaying the background-
      color paint by 500ms, which is pretty significant. As a workaround, add
      a div containing "visible" (but not really visible) text, which makes the
      background color get painted significantly sooner.
      
      Using position: absolute to avoid contributing to document height
      (which would cause unwanted scrollbars on some fullscreen routes).
    */}
    <div style={{opacity: 0.001, position: 'absolute', top: 0, left: 0}}>x</div>
  </body>
}

