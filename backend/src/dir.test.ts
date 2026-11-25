import { describe, expect, it } from "vitest";
import {
  calculateDirScore,
  DirScoreInputError,
  type DirScoreInput,
} from "./dir.js";

function calculate(
  d: unknown,
  i: unknown,
  r: unknown,
  highRisk = false,
  privacyVeto = false
) {
  return calculateDirScore({
    d,
    i,
    r,
    highRisk,
    noAiUsed: false,
    privacyVeto,
  });
}

describe("calculateDirScore", () => {
  it.each([
    { name: "TC-06: scenario A", d: 1, i: 1, r: 1, score: 0, band: "0-10" },
    {
      name: "TC-07: scenarios B/C",
      d: 5,
      i: 4,
      r: 5,
      score: 80,
      band: "61-100",
    },
    { name: "TC-08: scenario D", d: 2, i: 1, r: 2, score: 3, band: "0-10" },
  ])("$name returns the expected whole-number score and band", (testCase) => {
    expect(calculate(testCase.d, testCase.i, testCase.r)).toMatchObject({
      applicable: true,
      dirPercent: testCase.score,
      band: testCase.band,
      vetoed: false,
      warnings: [],
    });
  });

  it("TC-09: no-AI task is not applicable before a high-risk veto", () => {
    expect(
      calculateDirScore({
        d: undefined,
        i: undefined,
        r: undefined,
        highRisk: true,
        noAiUsed: true,
        privacyVeto: true,
      })
    ).toEqual({ applicable: false });
  });

  it.each([
    { field: "d", value: 0 },
    { field: "d", value: 6 },
    { field: "d", value: 2.5 },
    { field: "d", value: undefined },
    { field: "i", value: 0 },
    { field: "i", value: 6 },
    { field: "i", value: 2.5 },
    { field: "i", value: undefined },
    { field: "r", value: 0 },
    { field: "r", value: 6 },
    { field: "r", value: 2.5 },
    { field: "r", value: undefined },
  ] as const)(
    "TC-10: rejects invalid $field rating $value with HTTP 422",
    ({ field, value }) => {
      const input: DirScoreInput = {
        d: 1,
        i: 1,
        r: 1,
        highRisk: false,
        noAiUsed: false,
        privacyVeto: false,
      };
      input[field] = value;

      let thrown: unknown;
      try {
        calculateDirScore(input);
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(DirScoreInputError);
      if (!(thrown instanceof DirScoreInputError)) {
        return;
      }

      expect(thrown.statusCode).toBe(422);
      expect(thrown.code).toBe("VALIDATION_ERROR");
      expect(thrown.details).toEqual([
        { field, message: "Must be an integer from 1 to 5." },
      ]);
    }
  );

  it.each([1, 5])("TC-10: accepts the D rating boundary %s", (d) => {
    expect(calculate(d, 1, 1)).toMatchObject({ applicable: true, d });
  });

  it("TC-11: vetoes high-risk work below R=4", () => {
    expect(calculate(5, 5, 3, true)).toEqual({
      applicable: true,
      d: 5,
      i: 5,
      r: 3,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_LOW_REVIEW"],
    });
  });

  it("TC-11: does not veto high-risk work at R=4", () => {
    expect(calculate(5, 5, 4, true)).toMatchObject({
      dirPercent: 80,
      band: "61-100",
      vetoed: false,
      warnings: [],
    });
  });

  it("R-20: privacy veto stores D=1 and returns its warning", () => {
    expect(calculate(4, 5, 5, false, true)).toEqual({
      applicable: true,
      d: 1,
      i: 5,
      r: 5,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_PRIVACY"],
    });
  });

  it("returns both warning codes when both vetoes apply", () => {
    expect(calculate(4, 5, 3, true, true)).toMatchObject({
      d: 1,
      dirPercent: 0,
      band: "0-10",
      vetoed: true,
      warnings: ["VETO_LOW_REVIEW", "VETO_PRIVACY"],
    });
  });

  it.each([
    { d: 1, i: 3, r: 4, score: 9, band: "0-10" },
    { d: 1, i: 3, r: 5, score: 12, band: "11-35" },
    { d: 2, i: 4, r: 5, score: 32, band: "11-35" },
    { d: 3, i: 3, r: 5, score: 36, band: "36-60" },
    { d: 3, i: 5, r: 5, score: 60, band: "36-60" },
    { d: 4, i: 4, r: 5, score: 64, band: "61-100" },
  ])("TC-24: maps $score to band $band", ({ d, i, r, score, band }) => {
    expect(calculate(d, i, r)).toMatchObject({
      dirPercent: score,
      band,
    });
  });

  it.each([
    { d: 2, i: 1, r: 2, text: "3" },
    { d: 4, i: 4, r: 4, text: "51" },
  ])("TC-12: serializes the score as the integer %s", ({ d, i, r, text }) => {
    const result = calculate(d, i, r);
    expect("dirPercent" in result ? String(result.dirPercent) : null).toBe(
      text
    );
  });
});
