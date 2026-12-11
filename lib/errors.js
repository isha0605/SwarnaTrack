/** Framework-free error type so services can be used from seeds and scripts. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
export const notFound = (what = 'Record') => new HttpError(404, `${what} not found`);
export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const conflict = (msg, details) => new HttpError(409, msg, details);
