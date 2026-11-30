import type { Request } from 'express';
import type { UserRecord } from '../database/schema';

export interface AuthContext {
  user: UserRecord;
  /** Hash of the current session token (the sessions.id). */
  sessionId: string;
}

/** Express request after SessionGuard ran. */
export type AuthRequest = Request & { auth?: AuthContext };

export interface RequestMeta {
  userAgent?: string;
  ip?: string;
}

export function requestMeta(req: Request): RequestMeta {
  return {
    userAgent: req.headers['user-agent']?.slice(0, 500),
    ip: req.ip,
  };
}
