import dotenv from 'dotenv';

dotenv.config();

// Обязательные переменные — приложение не запустится без них.
function required(key: string): string {
  const val = process.env[key];
  if (!val || val.startsWith('change-me') || val === 'GENERATE_RANDOM_64_CHAR_STRING_HERE') {
    throw new Error('Environment variable ' + key + ' is required and must be set to a real value (not a placeholder)');
  }
  return val;
}

function duration(value: string, name: string): string {
  const normalized = value.trim();
  const match = /^([1-9]\d*)([smhd])$/.exec(normalized);

  if (!match) {
    throw new Error(name + ' must be a positive duration such as "15m" or "7d"');
  }

  const factors: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  const milliseconds = Number(match[1]) * factors[match[2]];

  if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) {
    throw new Error(name + ' is outside the supported duration range');
  }

  return normalized;
}

const jwtSecret = required('JWT_SECRET');
if (Buffer.byteLength(jwtSecret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long');
}

const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: process.env.NODE_ENV === 'production',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    secret: jwtSecret,
    accessExpires: duration(process.env.JWT_ACCESS_EXPIRES || '15m', 'JWT_ACCESS_EXPIRES'),
    refreshExpires: duration(process.env.JWT_REFRESH_EXPIRES || '7d', 'JWT_REFRESH_EXPIRES'),
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT || '',
    bucket: process.env.S3_BUCKET || 'kitchen-crm',
    accessKey: process.env.S3_ACCESS_KEY || '',
    secretKey: process.env.S3_SECRET_KEY || '',
  },
};

export default config;
