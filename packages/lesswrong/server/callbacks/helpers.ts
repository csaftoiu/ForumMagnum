import { randomSecret } from "@/lib/random";

export function getRejectionMessage(rejectedContentLink: string, rejectedReason: string|null) {
  // The supermod composer can send the entire message (with a possibly
  // hand-edited intro) rather than just the reasons; recognize it by the
  // "[content]" placeholder or the intro's opening line, and use it verbatim
  // with the link to the rejected content substituted for the placeholder.
  if (rejectedReason && (rejectedReason.includes('[content]') || rejectedReason.includes('Unfortunately, I rejected'))) {
    return rejectedReason.replace('[content]', rejectedContentLink);
  }
  let messageContents = `
  <p>Unfortunately, I rejected your ${rejectedContentLink}.</p>
  <p>We hold posts and comments here to a high standard, and we get a lot of content from new users, so we can't give detailed feedback on everything we reject.</p>`
  if (rejectedReason) {
    messageContents += `<p>Your content didn't meet the bar for at least the following reason(s):</p>
    <p>${rejectedReason}</p>`;
  }
  return messageContents;
}

export async function triggerReview(userId: string, context: ResolverContext, reason?: string) {
  const { Users } = context;
  // TODO: save the reason
  await  Users.rawUpdateOne({ _id: userId }, { $set: { needsReview: true } });
}

export function generateLinkSharingKey(): string {
  return randomSecret();
}
