import { DiscordIcon } from "./DiscordIcon";
import { GitHubIcon } from "./GitHubIcon";
import { CoffeeButton } from "./CoffeeButton";

export function AppFooter() {
  return (
    <footer className="shell footer">
      <div className="footer-brand">
        <img
          className="footer-logo"
          src="/mddex-logo.webp"
          srcSet="/mddex-logo.webp 1x, /mddex-logo@2x.webp 2x"
          width={48}
          height={48}
          alt="MDDEX"
        />
        <p>
          Independent fan-made tool.
          <br />
          Not affiliated with Mojang or Microsoft.
        </p>
      </div>
      <div className="footer-contact-actions">
        <a
          className="footer-github"
          href="https://github.com/lukivan8/mddex"
          target="_blank"
          rel="noopener noreferrer"
          title="MDDEX is open source (MIT)"
        >
          <GitHubIcon size={18} />
          GitHub
        </a>
        <span className="footer-discord" title="Contact on Discord">
          <DiscordIcon size={18} />
          <span className="sr-only">Discord: </span>
          lukivan8
        </span>
        <CoffeeButton />
      </div>
    </footer>
  );
}
