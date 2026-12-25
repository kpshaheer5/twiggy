export type GuardrailErrorCode =
  | "ALLERGEN_VIOLATION"
  | "DIET_VIOLATION"
  | "RESTAURANT_CLOSED"
  | "CART_CONFLICT"
  | "CONFIRMATION_REQUIRED"
  | "CONFIRMATION_INVALID"
  | "CONFIRMATION_EXPIRED"
  | "CONFIRMATION_REUSED"
  | "CONFIRMATION_USER_MISMATCH"
  | "CART_MODIFIED"
  | "HIGH_VALUE_CONFIRM_REQUIRED"
  | "ORDER_NOT_CANCELLABLE"
  | "EMPTY_CART"
  | "NOT_FOUND"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "BAD_REQUEST"
  | "CONFIG_ERROR";

export class AppError extends Error {
  public readonly code: GuardrailErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: GuardrailErrorCode,
    message: string,
    status = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }

  toJSON() {
    return {
      error: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
