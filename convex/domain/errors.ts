/**
 * Domain error hierarchy providing polymorphic status codes for HTTP endpoints
 * while keeping business rules decoupled from transport framing.
 */
export abstract class DomainError extends Error {
  abstract readonly statusCode: number;
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends DomainError {
  readonly statusCode = 401;
  readonly code = "UNAUTHORIZED";
}

export class ForbiddenError extends DomainError {
  readonly statusCode = 403;
  readonly code = "FORBIDDEN";
}

export class ValidationError extends DomainError {
  readonly statusCode = 400;
  readonly code = "VALIDATION_ERROR";
}

export class NotFoundError extends DomainError {
  readonly statusCode = 404;
  readonly code = "NOT_FOUND";
}

export class ConflictError extends DomainError {
  readonly statusCode = 409;
  readonly code = "CONFLICT";
}
