import { ApiRequestError } from './api';

export const errorMessage = (err: unknown, fallback = 'Something went wrong. Please try again.') =>
  err instanceof ApiRequestError ? err.message : fallback;
