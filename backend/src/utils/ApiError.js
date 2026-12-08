export class ApiError extends Error {
  constructor(status, message, { code, errors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const notFound = (what = 'Resource') => new ApiError(404, `${what} not found`);
