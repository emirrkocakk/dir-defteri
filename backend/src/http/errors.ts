import type { ErrorRequestHandler, Response } from "express";

/** openapi.yaml → components.schemas.Error.code enum'unun bu katmanda kullanılan alt kümesi. */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "EMAIL_TAKEN"
  | "FORBIDDEN"
  | "INVITE_EXPIRED"
  | "TEAM_FULL"
  | "ALREADY_MEMBER"
  | "PHASE_NUMBER_TAKEN"
  | "TASK_HAS_RECORDS"
  | "TASK_MARKED_NO_AI"
  | "SECRET_PATTERN_DETECTED"
  | "SELF_REVIEW_FORBIDDEN"
  | "SCORE_REQUIRED"
  | "INVALID_STATUS"
  | "INTERNAL_ERROR";

export interface FieldError {
  field: string;
  message: string;
}

/** Kontrattaki hata gövdesi: `{ code, message, details? }`. */
export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: FieldError[]
): void {
  res
    .status(status)
    .json(details?.length ? { code, message, details } : { code, message });
}

/** Servis katmanından fırlatılan, HTTP karşılığı belli hata. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: FieldError[]
  ) {
    super(message);
    this.name = "HttpError";
  }
}

interface ValidatorErrorItem {
  path?: string;
  message?: string;
}

interface ValidatorError {
  status?: number;
  errors?: ValidatorErrorItem[];
}

/** "/body/email" ya da ".body.email" → "email". */
function fieldName(path = ""): string {
  return path
    .replace(/^[./]?(body|query|params|path|cookies|headers)[./]?/, "")
    .replace(/\//g, ".");
}

function fieldErrors(err: ValidatorError): FieldError[] {
  return (err.errors ?? []).map((e) => ({
    field: fieldName(e.path),
    message: e.message ?? "Geçersiz değer",
  }));
}

/**
 * Tek hata işleyici: express-openapi-validator hatalarını kontrattaki kodlara çevirir.
 * Şemaya uymayan istek 400 değil 422 VALIDATION_ERROR döner (openapi.yaml ortak kurallar).
 * Beklenmeyen hatanın ayrıntısı istemciye sızdırılmaz.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof HttpError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  const status = (err as ValidatorError).status;
  if (status === 400 || status === 415) {
    sendError(
      res,
      422,
      "VALIDATION_ERROR",
      "İstek şemaya uymuyor.",
      fieldErrors(err)
    );
    return;
  }
  if (status === 401) {
    sendError(res, 401, "UNAUTHENTICATED", "Oturum yok veya süresi dolmuş.");
    return;
  }
  if (status === 404 || status === 405) {
    sendError(res, 404, "NOT_FOUND", "Kaynak bulunamadı.");
    return;
  }

  console.error("Beklenmeyen hata:", err instanceof Error ? err.message : err);
  sendError(res, 500, "INTERNAL_ERROR", "Beklenmeyen bir hata oluştu.");
};
