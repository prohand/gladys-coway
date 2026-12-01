// -----------------------------------------------------------------------------
// Errors of the Coway client. Each carries a `kind` the integration maps to a
// bilingual message for the Configuration screen (see src/messages.js).
// -----------------------------------------------------------------------------

export class CowayError extends Error {
  constructor(message, kind = 'api') {
    super(message);
    this.name = 'CowayError';
    this.kind = kind;
  }
}

// Wrong e-mail or password: retrying will not help until the user fixes them.
export class CowayAuthError extends CowayError {
  constructor(message) {
    super(message, 'auth');
    this.name = 'CowayAuthError';
  }
}

// Coway asks for a password change (password older than 60 days).
export class CowayPasswordExpiredError extends CowayError {
  constructor(message) {
    super(message, 'password_expired');
    this.name = 'CowayPasswordExpiredError';
  }
}

// Too many sign-ins: Coway blocks the account for about 24 hours.
export class CowayRateLimitedError extends CowayError {
  constructor(message) {
    super(message, 'rate_limited');
    this.name = 'CowayRateLimitedError';
  }
}

export class CowayMaintenanceError extends CowayError {
  constructor(message) {
    super(message, 'maintenance');
    this.name = 'CowayMaintenanceError';
  }
}

// The access token was refused before its stated expiry: a new sign-in fixes it.
export class CowayTokenRejectedError extends CowayError {
  constructor(message) {
    super(message, 'token');
    this.name = 'CowayTokenRejectedError';
  }
}
