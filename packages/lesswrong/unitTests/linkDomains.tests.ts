import { linkDomainsSetting } from '@/lib/instanceSettings';
import { classifyHost, classifyLink } from '@/lib/routeUtil';
import { routePreviewComponentMapping } from '@/lib/routeChecks/hoverPreviewRoutes';
import { parseRouteWithErrors } from '@/lib/routeChecks/parseRouteWithErrors';
import { prodLw } from '@/server/settings/prodLw';

describe('Forum link domains', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps LessWrong's domains when linkDomains is unset", () => {
    jest.spyOn(linkDomainsSetting, 'get').mockReturnValue(null);
    expect(classifyHost('www.lesswrong.com')).toBe('onsite');
    expect(classifyHost('www.greaterwrong.com')).toBe('mirrorOfUs');
    expect(classifyHost('forum.osaidefense.org')).toBe('offsite');
  });

  it('uses the configured Forum host and preserves local preview paths, queries, and fragments', () => {
    jest.spyOn(linkDomainsSetting, 'get').mockReturnValue(prodLw.linkDomains);
    const origin = new URL(prodLw.siteUrl);
    expect(prodLw.linkDomains).toEqual({ onsiteDomains: [origin.host], mirrorDomains: [] });
    for (const sample of prodLw.linkPreviewSamples.paths) {
      expect(classifyLink(new URL(sample, origin).href)).toBe('onsite');
      const { routePattern } = parseRouteWithErrors(sample);
      expect(routePattern).toBeDefined();
      expect(prodLw.linkPreviewSamples.unusedRoutes).not.toContain(routePattern);
    }
    const path = prodLw.linkPreviewSamples.paths[0] + '?commentId=example#section';
    expect(classifyLink(path)).toBe('onsite');
    expect(classifyLink(origin.origin + path)).toBe('onsite');
    expect(classifyLink('//' + origin.host + path)).toBe('onsite');
    expect(parseRouteWithErrors(path)).toMatchObject({
      url: path,
      query: { commentId: 'example' },
      hash: '#section',
    });
  });

  it('only hides known preview routes', () => {
    expect(Object.keys(routePreviewComponentMapping)).toEqual(
      expect.arrayContaining(prodLw.linkPreviewSamples.unusedRoutes)
    );
  });

  it('keeps upstream policy and article links, other apps, and external hosts offsite', () => {
    jest.spyOn(linkDomainsSetting, 'get').mockReturnValue(prodLw.linkDomains);
    const host = new URL(prodLw.siteUrl).hostname;
    for (const href of [
      'https://forum.osaidefense.org/contact',
      'https://forum.osaidefense.org/terms',
      'https://forum.osaidefense.org/privacy',
      '//forum.osaidefense.org/posts/source-id/article?commentId=example#section',
      'https://www.lesswrong.com/posts/example',
      'https://www.greaterwrong.com/',
      'https://osaid.io/',
      'https://www.osaid.io/',
      'https://mm.osaid.io/',
      'https://chat.osaid.io/',
      'https://rocket.osaid.io/',
      'https://auth.osaid.io/login?returnTo=%2Fposts%2Fexample#section',
      `https://www.${host}/`,
      `https://${host}.example.org/`,
    ]) {
      expect({ href, type: classifyLink(href) }).toEqual({ href, type: 'offsite' });
    }
  });
});
