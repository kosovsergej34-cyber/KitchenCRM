import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'crypto';
import config from '../config/env.js';

// S3-совместимое хранилище (MinIO в dev, любой S3 в production)
const s3Client = new S3Client({
  endpoint: config.s3.endpoint,
  region: 'ru-1',
  credentials: {
    accessKeyId: config.s3.accessKey,
    secretAccessKey: config.s3.secretKey,
  },
  forcePathStyle: true,
});

export const fileService = {
  /** Загрузить файл в S3, вернуть ключ */
  async upload(buffer: Buffer, contentType: string, folder: string = 'documents'): Promise<string> {
    const ext = contentType.split('/')[1] || 'bin';
    const key = `${folder}/${crypto.randomUUID()}.${ext}`;

    await s3Client.send(new PutObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      ServerSideEncryption: 'AES256',
    }));

    return key;
  },

  /** Получить подписанную URL для скачивания (15 минут) */
  async getDownloadUrl(key: string, expiresIn: number = 900): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
    });
    return getSignedUrl(s3Client, command, { expiresIn });
  },

  /** Удалить файл */
  async delete(key: string): Promise<void> {
    await s3Client.send(new DeleteObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
    }));
  },

  /** Проверить конфигурацию S3 */
  isConfigured(): boolean {
    return !!(config.s3.endpoint && config.s3.accessKey && config.s3.secretKey);
  },
};
