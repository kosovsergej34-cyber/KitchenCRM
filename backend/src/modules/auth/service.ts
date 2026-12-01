import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../../config/prisma.js';
import config from '../../config/env.js';
import type { UserPayload } from '../../middleware/types.js';

function signAccessToken(payload: UserPayload): string {
  return jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.accessExpires as any });
}

function signRefreshToken(payload: UserPayload): { token: string; expiresAt: Date } {
  const token = crypto.randomUUID();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  return { token, expiresAt };
}

export const authService = {
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role?: string;
  }) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw { status: 409, message: 'Пользователь с таким email уже существует' };
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role: (data.role as any) || 'MANAGER',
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
    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });
    if (!stored || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw { status: 401, message: 'Недействительный refresh-токен' };
    }
    // Ротация: удаляем старый, выдаём новый
    await prisma.refreshToken.delete({ where: { id: stored.id } });
    return this.issueTokens(stored.user);
  },

  async issueTokens(user: { id: string; email: string; role: string }) {
    const payload: UserPayload = {
      userId: user.id,
      email: user.email,
      role: user.role as any,
    };
    const accessToken = signAccessToken(payload);
    const { token: refreshToken, expiresAt } = signRefreshToken(payload);
    await prisma.refreshToken.create({
      data: { token: refreshToken, userId: user.id, expiresAt },
    });
    return { accessToken, refreshToken, user: payload };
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
    if (!user) throw { status: 404, message: 'Пользователь не найден' };
    return user;
  },
};
