/** The requested entry is no longer in the workbook (deleted elsewhere). */
export class NotFoundError extends Error {
  constructor(message = "This entry no longer exists in the workbook.") {
    super(message);
    this.name = "NotFoundError";
  }
}

/** The user must sign in (again) before the workbook can be reached. */
export class AuthRequiredError extends Error {
  constructor(message = "Your session has expired. Please sign in again.") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

/** Anything else that went wrong while talking to the workbook; the message is safe to show. */
export class DataSourceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DataSourceError";
  }
}
