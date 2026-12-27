import { trackEvent } from "../features/analytics/analytics.browser";
import { Link } from "@tanstack/react-router";
import { Button } from "@heroui/react";
import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { warmIdentity } from "../features/sharing/identity.browser";
import { useGame } from "./game";
import { GameMenu } from "./GameMenu";

const COMMUNITY = {
  1: { id: "community", to: "/mcd1/community", label: "Community builds" },
  2: { id: "community", to: "/community", label: "Community builds" },
} as const;
/** Only pages a game really has, so no link leads to the other game. */
const PAGES = {
  1: [
    { id: "build", to: "/mcd1/build", label: "Build" },
    { id: "collection", to: "/mcd1/catalog", label: "Catalog" },
  ],
  2: [
    { id: "build", to: "/build", label: "Build" },
    { id: "collection", to: "/collection", label: "Catalog" },
    { id: "mobs", to: "/mobs", search: { q: undefined }, label: "Mobs" },
    { id: "resources", to: "/resources", label: "Resources" },
  ],
} as const;
const trackBuild = () => trackEvent("build_navigation");

export function AppHeader({
  active,
  children,
}: {
  active?: "collection" | "build" | "mobs" | "community" | "resources";
  children?: ReactNode;
}) {
  const game = useGame();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    void warmIdentity().catch(() => {});
  }, []);
  return (
    <header
      className="app-header"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          setMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="shell header-inner">
        <GameMenu game={game} onCatalog={active === "collection"} />
        <nav className="desktop-navigation" aria-label="Main navigation">
          {PAGES[game].map(({ id, label, ...page }) => (
            <Link
              key={id}
              {...page}
              onClick={id === "build" && game === 2 ? trackBuild : undefined}
              className="nav-link"
              aria-current={active === id ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        {children}
        <Link
          to={COMMUNITY[game].to}
          className="nav-link community-nav-link"
          aria-current={active === "community" ? "page" : undefined}
        >
          Community builds
        </Link>
        <Button
          ref={menuButton}
          isIconOnly
          variant="ghost"
          className="mobile-menu-toggle"
          aria-label={
            menuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onPress={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? (
            <X size={22} aria-hidden="true" />
          ) : (
            <Menu size={22} aria-hidden="true" />
          )}
        </Button>
      </div>
      <nav
        id={menuId}
        className="mobile-navigation shell"
        aria-label="Mobile navigation"
        hidden={!menuOpen}
      >
        <ul>
          {[...PAGES[game], COMMUNITY[game]].map(
            ({ id, label, ...page }) => (
              <li key={id}>
                <Link
                  {...page}
                  className="nav-link"
                  aria-current={active === id ? "page" : undefined}
                  onClick={() => {
                    if (id === "build" && game === 2) trackBuild();
                    setMenuOpen(false);
                  }}
                >
                  {label}
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
    </header>
  );
}
