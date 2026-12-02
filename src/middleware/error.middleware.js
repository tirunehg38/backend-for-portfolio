import { ZodError } from "zod";
import { getEnv } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: {
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

export function errorHandler(err, _req, res, _next) {
  const env = getEnv();

  if (err instanceof ZodError) {
    return res.status(400).json({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: "Uploaded file exceeds the allowed size limit.",
      },
    });
  }

  if (err?.code === "23505") {
    return res.status(409).json({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "A record with that unique value already exists.",
      },
    });
  }

  const statusCode = Number(err?.statusCode) || 500;
  const message =
    statusCode >= 500 && env.isProd
      ? "Internal server error"
      : err?.message || "Internal server error";

  if (statusCode >= 500 && !env.isTest) {
    console.error("Unhandled server error:", err);
  }

  return res.status(statusCode).json({
    ok: false,
    error: {
      code: "INTERNAL_ERROR",
      message,
    },
  });
}
