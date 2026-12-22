export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = statusCode === 404 ? 'NOT_FOUND' : 'BAD_REQUEST',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
