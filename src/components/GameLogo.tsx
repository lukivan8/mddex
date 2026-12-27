import { MCD1_ICON, type Game } from "./game";

/** Each game has its own face: the Key Golem for the first, the Blub for the second. */
export function GameLogo({ game, className }: { game: Game; className?: string }) {
  return game === 1 ? (
    <img className={className} src={MCD1_ICON} width={48} height={48} alt="" />
  ) : (
    <img
      className={className}
      src="/mddex-logo.webp"
      srcSet="/mddex-logo.webp 1x, /mddex-logo@2x.webp 2x"
      width={48}
      height={48}
      alt=""
    />
  );
}
