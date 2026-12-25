import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const AUDIO_DIR = path.join(UPLOADS_DIR, 'audio');
export const COVERS_DIR = path.join(UPLOADS_DIR, 'covers');

const S3_BUCKET = (process.env.S3_BUCKET || '').trim();
const S3_ENDPOINT = (process.env.S3_ENDPOINT || '').trim();
const S3_REGION = (process.env.S3_REGION || 'auto').trim();
const S3_ACCESS_KEY_ID = (process.env.S3_ACCESS_KEY_ID || '').trim();
const S3_SECRET_ACCESS_KEY = (process.env.S3_SECRET_ACCESS_KEY || '').trim();
const S3_PUBLIC_URL = (process.env.S3_PUBLIC_URL || '').trim().replace(/\/+$/, '');
const S3_FORCE_PATH_STYLE = process.env.S3_FORCE_PATH_STYLE === 'true';

const useCloud = Boolean(
  S3_BUCKET && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY && S3_PUBLIC_URL
);

if (!useCloud) {
  for (const dir of [UPLOADS_DIR, AUDIO_DIR, COVERS_DIR]) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {
      // ignore on read-only filesystems
    }
  }
}

let s3Client = null;
if (useCloud) {
  s3Client = new S3Client({
    region: S3_REGION,
    endpoint: S3_ENDPOINT || undefined,
    forcePathStyle: S3_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY,
    },
  });
}

export function isCloudStorage() {
  return useCloud;
}

export function getStorageMode() {
  return useCloud ? 'r2-s3' : 'local';
}

function getLocalDir(kind) {
  return kind === 'covers' ? COVERS_DIR : AUDIO_DIR;
}

export function localFileExists(kind, filename) {
  return fs.existsSync(path.join(getLocalDir(kind), filename));
}

export async function saveFile({ kind, filename, buffer, contentType }) {
  const safeKind = kind === 'covers' ? 'covers' : 'audio';
  const safeFilename = path.basename(filename);

  if (useCloud && s3Client) {
    const key = `${safeKind}/${safeFilename}`;
    await s3Client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType || 'application/octet-stream',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    return `${S3_PUBLIC_URL}/${key}`;
  }

  const diskPath = path.join(getLocalDir(safeKind), safeFilename);
  fs.writeFileSync(diskPath, buffer);
  return `/uploads/${safeKind}/${safeFilename}`;
}

export async function deleteFile(storedUrl) {
  if (!storedUrl || typeof storedUrl !== 'string') return;

  if (useCloud && s3Client && S3_PUBLIC_URL && storedUrl.startsWith(S3_PUBLIC_URL)) {
    const key = storedUrl.slice(S3_PUBLIC_URL.length).replace(/^\/+/, '');
    if (!key) return;
    try {
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: S3_BUCKET,
          Key: key,
        })
      );
    } catch {
      // ignore cloud cleanup error
    }
    return;
  }

  if (storedUrl.startsWith('/uploads/')) {
    const diskPath = path.join(UPLOADS_DIR, storedUrl.replace('/uploads/', ''));
    if (diskPath.startsWith(UPLOADS_DIR) && fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch {
        // ignore local cleanup error
      }
    }
  }
}
