import { useForumType } from '@/components/hooks/useForumType';
import { osaiHomeRailEnabled } from '@/lib/osaiHomeRail';
import { useCurrentUserId } from '../common/withUser';
import { usePrerenderablePathname } from '../next/usePrerenderablePathname';

export const OSAI_RAIL_MIN_WIDTH = 1280;

export function useOsaiHomeRail() {
  const { forumType } = useForumType();
  const pathname = usePrerenderablePathname();
  const currentUserId = useCurrentUserId();

  return pathname === '/' && !!currentUserId && osaiHomeRailEnabled(forumType);
}
