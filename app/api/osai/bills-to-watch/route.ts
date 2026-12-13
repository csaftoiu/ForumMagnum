import { mainSiteUrlSetting } from '@/lib/instanceSettings';
import { osaiHomeRailEnabled } from '@/lib/osaiHomeRail';
import { getForumTypeForRequest } from '@/server/utils/requestUtil';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const forumType = getForumTypeForRequest(request);
  const mainSiteUrl = mainSiteUrlSetting.get(forumType);
  if (!mainSiteUrl || !osaiHomeRailEnabled(forumType)) {
    return new Response(null, { status: 404 });
  }

  try {
    const response = await fetch(new URL('/bills-to-watch.json', mainSiteUrl), {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 300 },
    });
    if (!response.ok) return new Response(null, { status: 502 });

    const bills: unknown = await response.json();
    if (!Array.isArray(bills)) return new Response(null, { status: 502 });
    return Response.json(bills.filter((bill: unknown) => {
      if (!bill || typeof bill !== 'object') return false;
      const { number, title, status, url } = bill as Record<string, unknown>;
      return typeof number === 'string' && typeof title === 'string' && typeof status === 'string'
        && typeof url === 'string' && URL.canParse(url) && new URL(url).protocol === 'https:';
    }));
  } catch {
    return new Response(null, { status: 502 });
  }
}
