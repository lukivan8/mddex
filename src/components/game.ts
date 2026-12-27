import { useLocation } from "@tanstack/react-router";

export type Game = 1 | 2;
export const MCD1_ICON = "/mddex-logo-mcd1.svg";

/** Which game the current page is about. Everything outside /mcd1 is Dungeons 2. */
export const useGame = (): Game =>
  useLocation({
    select: ({ pathname }) => (/^\/mcd1(\/|$)/.test(pathname) ? 1 : 2),
  });
