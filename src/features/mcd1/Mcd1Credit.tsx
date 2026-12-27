import type { ReactNode } from "react";

export const Mcd1Credit = ({ children }: { children?: ReactNode }) => (
  <p className="mcd1-credit">
    Item data and artwork come from the{" "}
    <a
      href="https://minecraft.wiki/w/Minecraft_Dungeons"
      target="_blank"
      rel="noopener noreferrer"
    >
      Minecraft Wiki
    </a>{" "}
    (
    <a
      href="https://creativecommons.org/licenses/by-nc-sa/3.0/"
      target="_blank"
      rel="noopener noreferrer"
    >
      CC BY-NC-SA 3.0
    </a>
    ), shortened for this page. {children}
  </p>
);
