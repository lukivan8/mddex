import { Info } from "lucide-react";
import {
  CURRENT_GAME_UPDATE,
  CURRENT_GAME_VERSION,
} from "../lib/game-version";

export type GameVersionNoticeProps = {
  /** Game version the data on this page was recorded against. */
  dataVersion: string;
  /** Latest game version supported by MDDEX. Defaults to CURRENT_GAME_VERSION. */
  currentVersion?: string;
  /** Optional short clarification of what may be missing or unchanged. */
  note?: string;
  className?: string;
};

export function GameVersionNotice({
  dataVersion,
  currentVersion = CURRENT_GAME_VERSION,
  note,
  className = "",
}: GameVersionNoticeProps) {
  if (dataVersion === currentVersion) return null;
  return (
    <aside
      role="note"
      className={`game-version-notice ${className}`.trim()}
      aria-label={`Data based on game version ${dataVersion}`}
    >
      <Info size={16} aria-hidden="true" className="game-version-notice-icon" />
      <p className="game-version-notice-text">
        <span className="game-version-notice-badge">v{dataVersion} data</span>{" "}
        <span>
          Based on game version {dataVersion} (current: {currentVersion} ·{" "}
          {CURRENT_GAME_UPDATE}).{note ? ` ${note}` : ""}
        </span>
      </p>
    </aside>
  );
}
