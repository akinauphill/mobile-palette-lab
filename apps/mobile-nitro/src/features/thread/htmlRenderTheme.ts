import {
  HTML_RENDER_DEFAULT_FONTS,
  htmlRenderTheme,
  type HtmlRenderTheme,
} from "@t3tools/shared/htmlRender";
import { nativeColors } from "@t3tools/shared/mobileTheme";

import { type Theme, useTheme } from "../../ui/theme.ts";

const cache = new WeakMap<Theme, HtmlRenderTheme>();

/**
 * apps/mobile's mobileHtmlRenderTheme: the app theme as CSS variables for HTML renders and MCP
 * apps. WebViews cannot load bundled fonts, so it uses system stacks.
 * One object per theme, so a changed identity means a changed theme.
 */
export function useHtmlRenderTheme(): HtmlRenderTheme {
  const active = useTheme();
  let theme = cache.get(active);
  if (theme === undefined) {
    const { appearance, variables, palette: baseColors } = active;
    const canvas = variables["--color-screen"];
    const colors = active.systemColors
      ? {
          ...baseColors,
          background: variables["--color-screen"],
          foreground: variables["--color-foreground"],
          muted: variables["--color-subtle"],
          mutedForeground: variables["--color-foreground-muted"],
          border: variables["--color-border"],
          card: variables["--color-card"],
          primary: variables["--color-primary"],
          primaryForeground: variables["--color-primary-foreground"],
        }
      : baseColors;
    theme = htmlRenderTheme(
      { ...nativeColors(colors), canvas },
      appearance,
      HTML_RENDER_DEFAULT_FONTS,
    );
    cache.set(active, theme);
  }
  return theme;
}
