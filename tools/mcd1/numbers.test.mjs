import { describe, expect, it } from "vitest";
import { keepNumbers } from "./numbers.mjs";

describe("MCD1 import", () => {
  it("never gives a number away, even when an entry is gone for a while", () => {
    const entry = (slug) => ({ slot: "melee", slug });
    const first = keepNumbers([], {}, 1, [entry("a"), entry("b")]);
    const without = keepNumbers(first.list, first.retired, first.next, [entry("b"), entry("c")]);
    expect(without).toMatchObject({ list: [{ id: 2 }, { id: 3 }], next: 4, retired: { "melee/a": 1 } });
    const back = keepNumbers(without.list, without.retired, without.next, [entry("a"), entry("b"), entry("c")]);
    expect(back).toMatchObject({ list: [{ id: 1 }, { id: 2 }, { id: 3 }], next: 4 });
    expect(back.retired).toEqual({});
  });
});
