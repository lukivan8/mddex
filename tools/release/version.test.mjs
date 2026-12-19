import { describe, expect, it } from "vitest";
import {
  formatDlcVersion,
  parseIsoDate,
  parsePackageVersion,
  slugifyDlc,
} from "./version.mjs";

describe("DLC + date versioning", () => {
  it("slugifies DLC names consistently", () => {
    expect(slugifyDlc("The Humblers Awaken")).toBe("the-humblers-awaken");
    expect(slugifyDlc("  Echoes of the Void!  ")).toBe("echoes-of-the-void");
    expect(slugifyDlc("Hero's Trial 2")).toBe("heros-trial-2");
    expect(() => slugifyDlc("   ")).toThrow(/Invalid DLC name/);
  });

  it("formats SemVer-compatible package version, git tag, and changelog heading", () => {
    const info = formatDlcVersion({
      dlc: "The Humblers Awaken",
      date: "2026-12-19",
    });

    expect(info.packageVersion).toBe("2026.12.19-the-humblers-awaken");
    expect(info.tag).toBe("the-humblers-awaken-2026-12-19");
    expect(info.releaseTitle).toBe("The Humblers Awaken — 2026-12-19");
    expect(info.changelogHeading).toBe(
      "## The Humblers Awaken — 2026-12-19 (`2026.12.19-the-humblers-awaken`)",
    );
    expect(info.rev).toBeNull();
  });

  it("omits leading zeros in packageVersion month/day for SemVer compliance while keeping ISO dates in tags", () => {
    const info = formatDlcVersion({
      dlc: "The Humblers Awaken",
      date: "2027-01-05",
    });

    expect(info.packageVersion).toBe("2027.1.5-the-humblers-awaken");
    expect(info.tag).toBe("the-humblers-awaken-2027-01-05");
  });

  it("supports same-day revisions >= 2 and treats rev 1 as unnumbered", () => {
    const first = formatDlcVersion({
      dlc: "The Humblers Awaken",
      date: "2026-12-19",
      rev: 1,
    });
    expect(first.packageVersion).toBe("2026.12.19-the-humblers-awaken");
    expect(first.tag).toBe("the-humblers-awaken-2026-12-19");

    const second = formatDlcVersion({
      dlc: "The Humblers Awaken",
      date: "2026-12-19",
      rev: 2,
    });
    expect(second.packageVersion).toBe("2026.12.19-the-humblers-awaken.2");
    expect(second.tag).toBe("the-humblers-awaken-2026-12-19.2");
    expect(second.releaseTitle).toBe("The Humblers Awaken — 2026-12-19 (rev 2)");
  });

  it("rejects non-existent calendar dates and invalid revisions", () => {
    expect(() => parseIsoDate("2026-02-30")).toThrow(/does not exist/);
    expect(() => parseIsoDate("2026-13-01")).toThrow(/does not exist/);
    expect(() => parseIsoDate("2026/12/19")).toThrow(/Expected YYYY-MM-DD/);
    expect(() =>
      formatDlcVersion({ dlc: "The Humblers Awaken", date: "2026-12-19", rev: 0 }),
    ).toThrow(/Invalid revision/);
  });

  it("parses DLC + date package versions and returns null for legacy SemVer", () => {
    const parsed = parsePackageVersion("2026.12.19-the-humblers-awaken");
    expect(parsed).toMatchObject({
      dlcSlug: "the-humblers-awaken",
      dlcName: "The Humblers Awaken",
      date: "2026-12-19",
      rev: null,
      tag: "the-humblers-awaken-2026-12-19",
    });

    const parsedRev = parsePackageVersion("2027.1.5-the-humblers-awaken.3");
    expect(parsedRev).toMatchObject({
      dlcSlug: "the-humblers-awaken",
      date: "2027-01-05",
      rev: 3,
      tag: "the-humblers-awaken-2027-01-05.3",
    });

    expect(parsePackageVersion("2.4.1")).toBeNull();
    expect(parsePackageVersion("2026.02.30-the-humblers-awaken")).toBeNull();
  });
});
