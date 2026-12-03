export const ACTIVE_CARGO_EXCEPTION_STATUSES = ["submitted", "rework_required"] as const;
export const cargoExceptionStaleBefore = (now: Date, days = 7): Date =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
export const cargoExceptionAgeDays = (createdAt: Date | string, now: Date): number =>
  Math.max(0, Math.floor((now.getTime() - new Date(createdAt).getTime()) / 86_400_000));
export const isStaleCargoException = (status: string, createdAt: Date | string, now: Date, days = 7): boolean =>
  (ACTIVE_CARGO_EXCEPTION_STATUSES as readonly string[]).includes(status) &&
  new Date(createdAt).getTime() < cargoExceptionStaleBefore(now, days).getTime();
