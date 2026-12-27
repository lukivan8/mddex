import { Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Game } from "./game";
import { GameLogo } from "./GameLogo";

const HOME = { 1: "/mcd1/build", 2: "/build" } as const;
const CATALOG = { 1: "/mcd1/catalog", 2: "/collection" } as const;

/** The logo: shows the current game by its face and opens the choice of games. */
export function GameMenu({ game, onCatalog }: { game: Game; onCatalog: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div
      ref={root}
      className="game-menu"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !root.current?.contains(event.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="brand"
        aria-label={`MDDEX, Minecraft Dungeons ${game}. Choose game`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
      >
        <GameLogo game={game} />
        <span>MDDEX</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <ul id={id} hidden={!open}>
        {([1, 2] as const).map((value) => (
          <li key={value}>
            <Link
              // The other game opens on the page you are on; your own game on its builder.
              to={onCatalog && value !== game ? CATALOG[value] : HOME[value]}
              aria-current={value === game ? "true" : undefined}
              onClick={() => setOpen(false)}
            >
              <GameLogo game={value} />
              Dungeons {value}
              {value === game && <Check size={14} aria-hidden="true" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
