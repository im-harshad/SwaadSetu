export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const Errors = {
  badRequest: (message: string, code = "BAD_REQUEST", details?: unknown) =>
    new AppError(400, code, message, details),
  unauthorized: (message = "Authentication required", code = "UNAUTHORIZED") =>
    new AppError(401, code, message),
  forbidden: (message = "You do not have permission to perform this action", code = "FORBIDDEN") =>
    new AppError(403, code, message),
  notFound: (message = "Resource not found", code = "NOT_FOUND") =>
    new AppError(404, code, message),
  conflict: (message: string, code = "CONFLICT", details?: unknown) =>
    new AppError(409, code, message, details),
  tooManyRequests: (message = "Too many requests, please try again later", code = "RATE_LIMITED") =>
    new AppError(429, code, message),
  configError: (message: string, code = "SERVICE_NOT_CONFIGURED") =>
    new AppError(503, code, message),
};
