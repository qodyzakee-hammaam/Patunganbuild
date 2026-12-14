/**
 * Galat yang aman ditampilkan ke pengguna. Galat lain dianggap internal dan
 * hanya dicatat di server.
 */
export type AppErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT";

const statusByCode: Record<AppErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 400,
  CONFLICT: 409,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = statusByCode[code];
  }
}

export const unauthenticated = () => new AppError("UNAUTHENTICATED", "Masuk terlebih dahulu untuk melanjutkan.");
export const forbidden = (message = "Aksi ini hanya tersedia untuk Host.") => new AppError("FORBIDDEN", message);
export const notFound = (message = "Tagihan tidak ditemukan.") => new AppError("NOT_FOUND", message);
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const invalid = (message: string, fieldErrors?: Record<string, string[]>) =>
  new AppError("VALIDATION", message, fieldErrors);
