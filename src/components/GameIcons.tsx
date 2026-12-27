import { useGame } from "./game";

const ICONS = {
  1: [
    { rel: "icon", href: "/favicon-mcd1-48x48.png", type: "image/png", sizes: "48x48" },
    { rel: "apple-touch-icon", href: "/apple-touch-icon-mcd1.png", sizes: "180x180" },
  ],
  2: [
    { rel: "icon", href: "/favicon.ico", sizes: "any" },
    { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
  ],
};

/**
 * The tab icon follows the game. Only one game's icons are on a page at a time: with both,
 * the browser picks one by its own rules and may keep it after the game changes.
 */
export function GameIcons() {
  const game = useGame();
  return ICONS[game].map((icon) => <link key={icon.href} {...icon} />);
}
