export interface OsaiReturnOrigins {
  forumUrl: string;
  wwwUrl: string;
  chatUrl: string;
  rocketUrl: string | null;
}

/**
 * A return URL must be an absolute URL on exactly one of the configured site
 * origins (scheme, host and port), with no credentials, control characters or
 * backslashes, at most 2048 characters. A relative path ("/x", not "//x") is
 * taken as on this forum. Anything else becomes this forum's front page.
 */
export function validateReturnUrl(raw: string | null | undefined, config: OsaiReturnOrigins): string {
  const fallback = `${config.forumUrl}/`;
  // eslint-disable-next-line no-control-regex
  if (!raw || raw.length > 2048 || /[\u0000-\u001f\u007f\\]/.test(raw)) {
    return fallback;
  }
  const absolute = raw.startsWith("/") && !raw.startsWith("//") ? `${config.forumUrl}${raw}` : raw;
  let parsed: URL;
  try {
    parsed = new URL(absolute);
  } catch {
    return fallback;
  }
  const allowed = [config.forumUrl, config.wwwUrl, config.chatUrl, config.rocketUrl].filter(Boolean);
  if (parsed.username || parsed.password || !allowed.includes(parsed.origin)) {
    return fallback;
  }
  if (!absolute.toLowerCase().startsWith(`${parsed.origin}/`) && absolute.toLowerCase() !== parsed.origin) {
    // e.g. a default port written out, or other non-canonical spellings
    return fallback;
  }
  return parsed.href;
}
