declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
      organization?: { id: string; role: string };
    }
  }
}
export {};
