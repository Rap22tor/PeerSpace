import { describe, expect, it } from "vitest";
import { parseTags } from "../../src/client/src/utils/tags";

describe("parseTags", () => {
  it("returns an empty list when there are no tags", () => {
    expect(parseTags(null)).toEqual([]);
    expect(parseTags(undefined)).toEqual([]);
    expect(parseTags("")).toEqual([]);
  });

  it("trims tags and drops blank entries", () => {
    expect(parseTags(" math , ,algorithms,")).toEqual(["math", "algorithms"]);
  });

  it("drops repeated tags", () => {
    expect(parseTags("math, exam,math")).toEqual(["math", "exam"]);
  });
});
