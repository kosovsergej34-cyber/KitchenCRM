import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../../config/prisma.js';
import config from '../../config/env.js';
import type { UserPayload } from '../../middleware/types.js';
import { STAFF_AUDIENCE } from '../../middleware/auth.js';

type AssignableRole = Exclude<UserPayload['role'], 'OWNER'>;

const DURATION_FACTORS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

function signAccessToken(payload: UserPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.accessExpires as SignOptions['expiresIn'],
    algorithm: 'HS256',
    audience: STAFF_AUDIENCE,
  });
}

function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function parseDurationToMs(duration: string): number {
  const match = /^([1-9]\d*)([smhd])$/.exec(duration);
  if (!match) {
    throw new Error('JWT_REFRESH_EXPIRES must be a positive duration such as "7d"');
  }

  const amount = Number(match[1]);
  const milliseconds = amount * DURATION_FACTORS[match[2]];

  if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) {
    throw new Error('JWT_REFRESH_EXPIRES is outside the supported range');
  }

  return milliseconds;
}

function signRefreshToken(): { token: string; expiresAt: Date } {
  // 256 бит криптографической случайности; в БД сохраняется только SHA-256.
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + parseDurationToMs(config.jwt.refreshExpires));

  if (!Number.isFinite(expiresAt.getTime())) {
    throw new Error('JWT_REFRESH_EXPIRES produces an invalid expiration date');
  }

  return { token, expiresAt };
}

function toUserPayload(user: {
  id: string;
  email: string;
  role: string;
}): UserPayload {
  return {
    userId: user.id,
    email: user.email,
    role: user.role as UserPayload['role'],
  };
}

export const authService = {
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    // OWNER нельзя назначить через регистрацию. Роут дополнительно закрыт requireRole('OWNER').
    role?: AssignableRole;
  }) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw { status: 409, message: 'Пользователь с таким email уже существует' };
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: data.role ?? 'MANAGER',
      },
    });

    return this.issueTokens(user);
  },

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw { status: 401, message: 'Неверный email или пароль' };
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw { status: 401, message: 'Неверный email или пароль' };
    }

    return this.issueTokens(user);
  },

  async refresh(refreshToken: string) {
    if (typeof refreshToken !== 'string' || refreshToken.length < 32 || refreshToken.length > 256) {
      throw { status: 401, message: 'Недействительный refresh-токен' };
    }

    const tokenHash = hashRefreshToken(refreshToken);
    const now = new Date();

    // При двух одновременных запросах только один сможет погасить старый токен.
    // Если создание нового токена завершится ошибкой, транзакция откатит удаление старого.
    const rotated = await prisma.$transaction(async (tx) => {
      const stored = await tx.refreshToken.findUnique({
        where: { token: tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
        },
      });

      if (!stored) {
        return null;
      }

      const consumed = await tx.refreshToken.deleteMany({
        where: {
          id: stored.id,
          token: tokenHash,
        },
      });

      if (consumed.count !== 1 || stored.expiresAt <= now) {
        return null;
      }

      // Берём актуальную роль и состояние пользователя внутри той же транзакции.
      const user = await tx.user.findUnique({
        where: { id: stored.userId },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        return null;
      }

      const payload = toUserPayload(user);
      const accessToken = signAccessToken(payload);
      const nextRefresh = signRefreshToken();

      await tx.refreshToken.create({
        data: {
          token: hashRefreshToken(nextRefresh.token),
          userId: user.id,
          expiresAt: nextRefresh.expiresAt,
        },
      });

      return {
        accessToken,
        refreshToken: nextRefresh.token,
        user: payload,
      };
    });

    if (!rotated) {
      throw { status: 401, message: 'Недействительный refresh-токен' };
    }

    return rotated;
  },

  /** Отзыв refresh-токена при выходе. Идемпотентен: уже отозванный токен не ошибка. */
  async logout(refreshToken: string) {
    if (typeof refreshToken !== 'string' || refreshToken.length < 32 || refreshToken.length > 256) {
      return { revoked: 0 };
    }
    const tokenHash = hashRefreshToken(refreshToken);
    const result = await prisma.refreshToken.deleteMany({ where: { token: tokenHash } });
    return { revoked: result.count };
  },

  async issueTokens(user: { id: string; email: string; role: string }) {
    const payload = toUserPayload(user);
    const accessToken = signAccessToken(payload);
    const refresh = signRefreshToken();

    await prisma.refreshToken.create({
      data: {
        token: hashRefreshToken(refresh.token),
        userId: user.id,
        expiresAt: refresh.expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: refresh.token,
      user: payload,
    };
  },

  /** Справочник активных сотрудников (для селектов в формах) */
  async listUsers(role?: string) {
    const where: Record<string, unknown> = { isActive: true };
    if (role) where.role = role;
    return prisma.user.findMany({
      where,
      select: { id: true, firstName: true, lastName: true, role: true, email: true },
      orderBy: [{ role: 'asc' }, { lastName: 'asc' }],
    });
  },

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw { status: 404, message: 'Пользователь не найден' };
    }

    return user;
  },
};
