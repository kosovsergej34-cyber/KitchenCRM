import dotenv from 'dotenv';

dotenv.config();

// Обязательные переменные — приложение не запустится без них
function required(key: string): string {
  const val = process.env[key];
  if (!val || val.startsWith('change-me') || val === 'GENERATE_RANDOM_64_CHAR_STRING_HERE') {
    throw new Error(`Environment variable ${key} is required and must be set to a real value (not a placeholder)`);
  }
  return val;
}

const jwtSecret = required('JWT_SECRET');

const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') === 'development',
  isProd: process.env.NODE_ENV === 'production',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    secret: jwtSecret,
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT || '',
    bucket: process.env.S3_BUCKET || 'kitchen-crm',
    accessKey: process.env.S3_ACCESS_KEY || '',
    secretKey: process.env.S3_SECRET_KEY || '',
  },
};

export default config;
