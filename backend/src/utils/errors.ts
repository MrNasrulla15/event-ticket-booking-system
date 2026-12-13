/**
 * Base operational error carrying an HTTP status code for API error responses.
 */
export class AppError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

/**
 * Error thrown when an operation conflicts with existing persisted state (HTTP 409).
 */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}

/**
 * Error thrown when authentication fails or credentials are invalid (HTTP 401).
 */
export class UnauthorizedError extends AppError {
  constructor(message: string) {
    super(401, message);
  }
}

/**
 * Error thrown when an authenticated or origin-checked request is forbidden (HTTP 403).
 */
export class ForbiddenError extends AppError {
  constructor(message: string) {
    super(403, message);
  }
}

/**
 * Error thrown when a requested resource does not exist (HTTP 404).
 */
export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, message);
  }
}
