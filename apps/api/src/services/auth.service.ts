import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { AppError } from '../utils/AppError.js';

const jwtKey = new TextEncoder().encode(env.ACCESS_TOKEN_SECRET);
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
}

export function toPublicUser(user: { _id: unknown; email: string; displayName: string }): PublicUser {
  return { id: String(user._id), email: user.email, displayName: user.displayName };
}

async function createAccessToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer('portiq-api')
    .setAudience('portiq-web')
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(jwtKey);
}

async function createRefreshSession(userId: string, familyId: string = randomUUID()): Promise<string> {
  const token = randomBytes(48).toString('base64url');
  await RefreshSession.create({
    userId,
    tokenHash: hashToken(token),
    familyId,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
  });
  return token;
}

export async function issueSession(userId: string): Promise<{ accessToken: string; refreshToken: string }> {
  const [accessToken, refreshToken] = await Promise.all([
    createAccessToken(userId),
    createRefreshSession(userId),
  ]);
  return { accessToken, refreshToken };
}

export async function registerUser(input: { email: string; displayName: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  const existing = await User.exists({ email });
  if (existing) throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({ email, displayName: input.displayName.trim(), passwordHash });
    return { user: toPublicUser(user), session: await issueSession(String(user._id)) };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email.trim().toLowerCase() }).select('+passwordHash');
  const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !valid || user.status !== 'active') {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  return { user: toPublicUser(user), session: await issueSession(String(user._id)) };
}

export async function rotateRefreshToken(token: string) {
  const session = await RefreshSession.findOne({ tokenHash: hashToken(token) }).select('+tokenHash');
  if (!session) throw new AppError(401, 'INVALID_SESSION', 'Refresh session is invalid or expired');

  if (session.consumedAt || session.revokedAt) {
    await RefreshSession.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AppError(401, 'SESSION_REPLAY_DETECTED', 'Refresh session is no longer valid');
  }
  if (session.expiresAt.getTime() <= Date.now()) {
    await RefreshSession.updateOne({ _id: session._id }, { $set: { revokedAt: new Date() } });
    throw new AppError(401, 'SESSION_EXPIRED', 'Refresh session has expired');
  }

  const claimed = await RefreshSession.updateOne(
    { _id: session._id, consumedAt: null, revokedAt: null },
    { $set: { consumedAt: new Date() } },
  );
  if (claimed.modifiedCount !== 1) {
    await RefreshSession.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AppError(401, 'SESSION_REPLAY_DETECTED', 'Refresh session is no longer valid');
  }

  const user = await User.findById(session.userId);
  if (!user || user.status !== 'active') {
    await RefreshSession.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new AppError(401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable');
  }
  const refreshToken = await createRefreshSession(String(user._id), session.familyId);
  const accessToken = await createAccessToken(String(user._id));
  return { user: toPublicUser(user), accessToken, refreshToken };
}

export async function revokeRefreshToken(token: string): Promise<void> {
  const session = await RefreshSession.findOne({ tokenHash: hashToken(token) });
  if (session) await RefreshSession.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await RefreshSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function verifyAccessToken(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, jwtKey, { issuer: 'portiq-api', audience: 'portiq-web' });
    if (!payload.sub) throw new Error('Missing subject');
    return payload.sub;
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Access token is invalid or expired');
  }
}
