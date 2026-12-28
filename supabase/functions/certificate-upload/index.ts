import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { formatError, getServerKeys } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";

const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 10 * 1024 * 1024;
const EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function normalizeMime(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const lower = raw.toLowerCase().trim();
  if (lower === "image/jpg" || lower === "image/pjpeg") return "image/jpeg";
  return ALLOWED_MIME.has(lower) ? lower : null;
}

function decodeBase64(value: string): Uint8Array {
  const clean = value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const { adminKey } = getServerKeys();
    if (!supabaseUrl || !adminKey) return json({ error: "Server not configured" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Sign in to upload certificates" }, 401);

    const userClient = createClient(supabaseUrl, anonKey || adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData?.user) return json({ error: "Invalid or expired session" }, 401);
    const userId = userData.user.id;

    const body = await req.json();
    const fileType = normalizeMime(body?.file_type);
    const fileName = typeof body?.file_name === "string" ? body.file_name.trim().slice(0, 255) : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const org = typeof body?.issuing_organization === "string" ? body.issuing_organization.trim() : "";
    const base64 = typeof body?.content_base64 === "string" ? body.content_base64 : "";
    const certificateId = typeof body?.certificate_id === "string" ? body.certificate_id : null;

    if (!fileType || !fileName || !title || !org || !base64) {
      return json({ error: "Missing required certificate fields or file data." }, 400);
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64(base64);
    } catch {
      return json({ error: "Could not read the uploaded file." }, 400);
    }
    if (bytes.length === 0 || bytes.length > MAX_BYTES) {
      return json({ error: "File must be between 1 byte and 10 MB." }, 400);
    }

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const filePath = `${userId}/${crypto.randomUUID()}-${Date.now()}.${EXT[fileType]}`;
    let storageMode: "storage" | "database" = "storage";
    let uploaded = false;

    // Primary: private Supabase Storage bucket.
    const { error: uploadError } = await admin.storage.from("certificates")
      .upload(filePath, bytes, { contentType: fileType, upsert: true });
    uploaded = !uploadError;

    // Fallback: keep the encrypted-at-rest file bytes in the database so the vault
    // still works when mobile networks / Storage uploads fail.
    if (!uploaded) {
      storageMode = "database";
      const { error: blobError } = await admin.from("certificate_files").insert({
        file_path: filePath,
        user_id: userId,
        content_base64: base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64,
        file_type: fileType,
        file_size: bytes.length,
      });
      if (blobError) throw blobError;
    }

    const payload = {
      title,
      issuing_organization: org,
      issue_date: typeof body?.issue_date === "string" && body.issue_date ? body.issue_date : null,
      description: typeof body?.description === "string" && body.description.trim() ? body.description.trim() : null,
      file_path: filePath,
      file_name: fileName,
      file_type: fileType,
      file_size: bytes.length,
      storage_mode: storageMode,
      updated_at: new Date().toISOString(),
    };

    const { data: cert, error: dbError } = certificateId
      ? await admin.from("certificates").update(payload).eq("id", certificateId).eq("user_id", userId).select().maybeSingle()
      : await admin.from("certificates").insert({ ...payload, user_id: userId }).select().maybeSingle();

    if (dbError || !cert) {
      if (uploaded) await admin.storage.from("certificates").remove([filePath]);
      else await admin.from("certificate_files").delete().eq("file_path", filePath);
      throw dbError ?? new Error("Could not save certificate record.");
    }

    return json({ ok: true, certificate: cert, storage_mode: storageMode });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
