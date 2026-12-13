// OSAI Defense's colours and fonts, matching the main site (osaidefense.org).
// Used instead of the LessWrong site theme when the `siteTheme` setting is
// "osai". Anything not listed here keeps the default palette's value.
//
// Brand colours (src/styles/global.css in OSAIDefense/www):
//   navy #0a1730 / #11223f / #1b3157 / #2a4470, ivory #fbf8f1 / #f4efe3,
//   blue #1f5fff, dark blue #1749cc, light blue #8fb0ff / #e6edff
//
// The ivory page background is set in components/layout/pageBackground.css,
// which is static CSS and can't read the theme.

const sansSerifStack = [
  'GreekFallback', // Ensures that greek letters render consistently
  '"Public Sans"',
  'system-ui',
  '-apple-system',
  '"Segoe UI"',
  'Roboto',
  '"Helvetica Neue"',
  'Arial',
  'sans-serif',
].join(',');

const serifStack = [
  '"Source Serif 4"',
  'Georgia',
  '"Times New Roman"',
  'serif',
].join(',');

// Variable fonts, Latin subset, SIL Open Font License (see public/fonts/osai).
// Declared in Layout's global styles; browsers only download the ones in use.
// The names need their own quotes: unquoted, "Source Serif 4" is invalid CSS
// (the 4) and browsers ignore the font.
export const osaiFontFaces = [
  { fontFamily: '"Public Sans"', fontStyle: "normal", fontWeight: "100 900", file: "public-sans-latin-wght-normal" },
  { fontFamily: '"Public Sans"', fontStyle: "italic", fontWeight: "100 900", file: "public-sans-latin-wght-italic" },
  { fontFamily: '"Source Serif 4"', fontStyle: "normal", fontWeight: "200 900", file: "source-serif-4-latin-wght-normal" },
  { fontFamily: '"Source Serif 4"', fontStyle: "italic", fontWeight: "200 900", file: "source-serif-4-latin-wght-italic" },
].map(({ file, ...face }) => ({
  ...face,
  fontDisplay: "swap",
  src: `url('/fonts/osai/${file}.woff2') format('woff2')`,
}));

export const osaiTheme: SiteThemeSpecification = {
  componentPalette: (dark: boolean) => {
    const primary = {
      main: dark ? "#5b8cff" : "#1f5fff",
      dark: dark ? "#4775e6" : "#1749cc",
      light: "#8fb0ff",
    };
    return {
      fonts: {
        sansSerifStack,
        serifStack,
        headerStack: serifStack,
      },
      primary,
      secondary: primary,
      lwTertiary: {
        main: "light-dark(#2a4470,#8fb0ff)",
        dark: "light-dark(#1749cc,#8fb0ff)",
      },
      text: {
        primaryAlert: "light-dark(#2a4470,#b9ccff)",
        primaryDarkOnDim: "light-dark(#11223f,#c5d5ff)",
      },
      link: {
        color: "light-dark(#1749cc,#8fb0ff)",
        primaryDim: "light-dark(#4a78e0,#5b8cff)",
        visited: "light-dark(#6a4fa3,#b7a4e6)",
      },
      icon: {
        commentsBubble: {
          newPromoted: "#8fb0ff",
        },
      },
      border: {
        primaryHighlight: "light-dark(#8fb0ff,#2a4470)",
        primaryHighlight2: "light-dark(#c5d5ff,#2a4470)",
        secondaryHighlight: "light-dark(#b9c9ee,#1b3157)",
        secondaryHighlight2: "light-dark(#dbe5ff,#1b3157)",
        primaryTranslucent: "rgba(31,95,255,.7)",
      },
      background: {
        default: "light-dark(#fbf8f1,#262626)",
        hover: "#f4efe3",
        primaryDim: "light-dark(#e6edff,#1b2a47)",
        primarySlightlyDim: "light-dark(#d3dfff,#1b3157)",
        primaryTranslucent: "light-dark(rgba(31,95,255,0.1),rgba(91,140,255,0.3))",
        primaryTranslucentHeavy: "light-dark(rgba(31,95,255,0.35),rgba(91,140,255,0.6))",
      },
      panelBackground: {
        commentModeratorHat: "light-dark(#e6edff,#16223a)",
      },
      buttons: {
        alwaysPrimary: "#1f5fff",
        groupTypesMultiselect: {
          background: "rgba(31,95,255,0.9)",
          hoverBackground: "rgba(31,95,255,0.5)",
        },
      },
      sideItemIndicator: {
        sideComment: primary.main,
      },
      tab: {
        active: {
          background: primary.main,
          hover: {
            background: dark ? "rgba(91,140,255,0.7)" : "rgba(31,95,255,0.7)",
          },
        },
      },
      blockquoteHighlight: {
        commentHovered: "light-dark(#dbe5ff,#1b3157)",
        individualQuoteHovered: "light-dark(#dbe5ff,#1b3157)",
      },
      eventsHomeLoadMoreHover: "#1749cc",
    };
  },
  make: () => ({
    isLW: true,
    isAF: false,
    // These two use the LessWrong header font directly, not the palette's.
    typography: {
      title: { fontFamily: serifStack },
      headerStyle: { fontFamily: serifStack },
    },
  }),
};
