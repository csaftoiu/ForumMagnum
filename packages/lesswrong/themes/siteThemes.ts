import { siteThemeSetting, type ForumTypeString } from '@/lib/instanceSettings';
import { osaiTheme } from './osaiTheme';

export const lessWrongTheme: SiteThemeSpecification = {
  componentPalette: (dark: boolean) => ({
  }),
  make: (palette: ThemePalette) => ({
    isLW: true,
    isAF: false,
  }),
};
export const alignmentForumTheme: SiteThemeSpecification = {
  componentPalette: (dark: boolean) => ({
  }),
  make: (palette: ThemePalette) => ({
    isLW: false,
    isAF: true,
  }),
};

export const getSiteTheme = (forumType: ForumTypeString): SiteThemeSpecification => {
  if (forumType === 'AlignmentForum') return alignmentForumTheme;
  else if (siteThemeSetting.get(forumType) === 'osai') return osaiTheme;
  else return lessWrongTheme;
}
