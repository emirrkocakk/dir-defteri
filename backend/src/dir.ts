export type DirBand = "0-10" | "11-35" | "36-60" | "61-100";
export type DirWarning = "VETO_LOW_REVIEW" | "VETO_PRIVACY";
export type DirRatingField = "d" | "i" | "r";

export interface DirScoreInput {
  d: unknown;
  i: unknown;
  r: unknown;
  highRisk: boolean;
  noAiUsed: boolean;
  privacyVeto: boolean;
}

export type DirScoreResult =
  | { applicable: false }
  | {
      applicable: true;
      d: number;
      i: number;
      r: number;
      dirPercent: number;
      band: DirBand;
      vetoed: boolean;
      warnings: DirWarning[];
    };

export class DirScoreInputError extends Error {
  readonly code = "VALIDATION_ERROR";
  readonly statusCode = 422;
  readonly details: { field: DirRatingField; message: string }[];

  constructor(field: DirRatingField) {
    super("D, I, and R ratings must be integers from 1 to 5.");
    this.name = "DirScoreInputError";
    this.details = [{ field, message: "Must be an integer from 1 to 5." }];
  }
}

function parseRating(value: unknown, field: DirRatingField): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 5
  ) {
    throw new DirScoreInputError(field);
  }

  return value;
}

function getBand(score: number): DirBand {
  if (score <= 10) {
    return "0-10";
  }
  if (score <= 35) {
    return "11-35";
  }
  if (score <= 60) {
    return "36-60";
  }
  return "61-100";
}

export function calculateDirScore(input: DirScoreInput): DirScoreResult {
  if (input.noAiUsed) {
    return { applicable: false };
  }

  const d = parseRating(input.d, "d");
  const i = parseRating(input.i, "i");
  const r = parseRating(input.r, "r");
  const lowReviewVeto = input.highRisk && r < 4;
  const warnings: DirWarning[] = [];

  if (lowReviewVeto) {
    warnings.push("VETO_LOW_REVIEW");
  }
  if (input.privacyVeto) {
    warnings.push("VETO_PRIVACY");
  }

  const effectiveD = input.privacyVeto ? 1 : d;
  const vetoed = lowReviewVeto || input.privacyVeto;
  const dirPercent = vetoed ? 0 : Math.floor((effectiveD * i * r * 8) / 10);

  return {
    applicable: true,
    d: effectiveD,
    i,
    r,
    dirPercent,
    band: getBand(dirPercent),
    vetoed,
    warnings,
  };
}
