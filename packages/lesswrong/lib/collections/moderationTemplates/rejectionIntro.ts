/**
 * Standard intro shown read-only above the moderator-written rejection
 * reason, and prepended to the message the rejected user receives.
 */
export const standardRejectionIntroHtml = `
  <p>Unfortunately, I rejected your [content].</p>
  <p>We hold posts and comments here to a high standard, and we get a lot of content from new users, so we can't give detailed feedback on everything we reject.</p>
  <p>Your content didn't meet the bar for at least the following reason(s):</p>
`;

/** Appended to the rejection message when the moderator also disables the user's permissions */
export const disabledPermissionsRejectionHtml = `<p>I've also disabled your account's ability to post, comment, vote and send messages.</p>`;

/** One-line version, for the composer's collapsed intro */
export const standardRejectionIntroPlaintext = standardRejectionIntroHtml
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
