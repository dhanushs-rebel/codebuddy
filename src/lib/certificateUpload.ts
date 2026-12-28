import type { SupabaseClient } from '@supabase/supabase-js';

export const CERT_ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const CERT_MAX_BYTES = 10 * 1024 * 1024;
const FUNCTION_MAX_BASE64 = 5 * 1024 * 1024;

export function normalizeCertMime(file: File): string | null {
  const raw = file.type.toLowerCase().trim();
  if (raw === 'image/jpg' || raw === 'image/pjpeg') return 'image/jpeg';
  if (CERT_ALLOWED_MIME.includes(raw)) return raw;
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'pdf') return 'application/pdf';
  return null;
}

export type PreparedCertFile = {
  blob: Blob;
  fileName: string;
  mime: string;
  size: number;
};

/**
 * Phone camera photos are often 3–10 MB and fail on slow mobile connections.
 * Scale images down to a crisp 1800px max side and encode as JPEG (~150–600 KB)
 * before uploading. PDFs pass through unchanged.
 */
export async function prepareCertFile(file: File, mime: string): Promise<PreparedCertFile> {
  if (mime === 'application/pdf') {
    return { blob: file, fileName: file.name, mime, size: file.size };
  }

  const maxSide = 1800;
  let width = 0;
  let height = 0;
  let drawable: ImageBitmap | HTMLImageElement | null = null;
  let objectUrl = '';

  try {
    if ('createImageBitmap' in window) {
      try {
        drawable = await createImageBitmap(file, { imageOrientation: 'from-image' });
        width = drawable.width;
        height = drawable.height;
      } catch {
        drawable = null;
      }
    }
    if (!drawable) {
      objectUrl = URL.createObjectURL(file);
      drawable = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not read this image.'));
        img.src = objectUrl;
      });
      width = drawable.naturalWidth;
      height = drawable.naturalHeight;
    }

    if (width <= 0 || height <= 0) throw new Error('Could not read image dimensions.');

    const scale = Math.min(1, maxSide / Math.max(width, height));
    const outW = Math.max(1, Math.round(width * scale));
    const outH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(drawable, 0, 0, outW, outH);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new Error('Could not compress this image.');

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'certificate';
    return {
      blob,
      fileName: `${baseName}.jpg`,
      mime: 'image/jpeg',
      size: blob.size,
    };
  } catch {
    // If compression is unsupported for this format, upload the original file.
    return { blob: file, fileName: file.name, mime, size: file.size };
  } finally {
    if (typeof ImageBitmap !== 'undefined' && drawable instanceof ImageBitmap) {
      drawable.close();
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read the file for upload.'));
    reader.readAsDataURL(blob);
  });
}

async function uploadToStorage(
  sb: SupabaseClient,
  filePath: string,
  prepared: PreparedCertFile,
): Promise<{ ok: true; mode: 'storage' } | { ok: false; error: string }> {
  let last = 'Upload failed.';
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await sb.storage.from('certificates').upload(filePath, prepared.blob, {
      contentType: prepared.mime,
      upsert: true,
    });
    if (!error) return { ok: true, mode: 'storage' };
    last = error.message;
    if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
  }
  return { ok: false, error: last };
}

export type AlternativeUploadResult =
  | { ok: true; storage_mode: 'storage' | 'database'; certificate: Record<string, unknown> }
  | { ok: false; error: string };

/**
 * Alternative upload method: sends base64 JSON to an Edge Function (no multipart),
 * which stores the file in Supabase Storage and falls back to the database if
 * Storage rejects the upload.
 */
export async function uploadCertificateAlternative(
  sb: SupabaseClient,
  input: {
    prepared: PreparedCertFile;
    title: string;
    issuing_organization: string;
    issue_date: string | null;
    description: string | null;
    certificateId?: string;
  },
): Promise<AlternativeUploadResult> {
  const base64 = await blobToBase64(input.prepared.blob);
  if (base64.length > FUNCTION_MAX_BASE64) {
    return { ok: false, error: 'File is too large for the backup upload method.' };
  }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { ok: false, error: 'Your session expired. Sign in again and retry.' };

  const { data, error } = await sb.functions.invoke('certificate-upload', {
    headers: { Authorization: `Bearer ${session.access_token}` },
    body: {
      content_base64: base64,
      file_name: input.prepared.fileName,
      file_type: input.prepared.mime,
      title: input.title,
      issuing_organization: input.issuing_organization,
      issue_date: input.issue_date,
      description: input.description,
      certificate_id: input.certificateId,
    },
  });
  if (error) return { ok: false, error: error.message };
  if (!data?.ok) return { ok: false, error: String(data?.error ?? 'Backup upload failed.') };
  return { ok: true, storage_mode: data.storage_mode, certificate: data.certificate };
}

export async function tryDirectCertificateUpload(
  sb: SupabaseClient,
  filePath: string,
  prepared: PreparedCertFile,
) {
  return uploadToStorage(sb, filePath, prepared);
}
