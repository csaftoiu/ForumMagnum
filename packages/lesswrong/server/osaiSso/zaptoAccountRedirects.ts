import { NextResponse, type NextRequest } from 'next/server';
import { zaptoAccountHref, osaiAccountAction } from '@/lib/auth/osaiAccountLinks';
import { ZAPTO_FORUM_ORIGIN } from '@/lib/auth/zaptoNativeAuth';

export function redirectToZaptoAccount(request: NextRequest, action: NonNullable<ReturnType<typeof osaiAccountAction>>) {
  const raw = request.nextUrl.searchParams.get('return');
  const target = raw && URL.canParse(raw, ZAPTO_FORUM_ORIGIN) ? new URL(raw, ZAPTO_FORUM_ORIGIN) : null;
  const returnTo = target?.origin === ZAPTO_FORUM_ORIGIN
    ? target.pathname + target.search + target.hash
    : '/';
  return NextResponse.redirect(new URL(zaptoAccountHref(action, returnTo), ZAPTO_FORUM_ORIGIN), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
