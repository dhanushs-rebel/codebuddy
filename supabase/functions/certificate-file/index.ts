import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { formatError, getServerKeys } from "../_shared/serverAuth.ts";
import { json, preflight } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  const preflightResponse = preflight(req);
  if (preflightResponse) return preflightResponse;
  try {
    if (req.method !== "GET" && req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const { adminKey } = getServerKeys();
    if (!supabaseUrl || !adminKey) return json({ error: "Server not configured" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Sign in to open certificates" }, 401);

    const userClient = createClient(supabaseUrl, anonKey || adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData?.user) return json({ error: "Invalid or expired session" }, 401);
    const userId = userData.user.id;

    const url = new URL(req.url);
    let filePath = url.searchParams.get("file_path") ?? "";
    let download = url.searchParams.get("download") === "1";
    let fileName = url.searchParams.get("file_name") ?? "certificate";
    if (req.method === "POST") {
      try {
        const body = await req.json();
        filePath = typeof body?.file_path === "string" ? body.file_path : filePath;
        download = Boolean(body?.download) || download;
        fileName = typeof body?.file_name === "string" ? body.file_name : fileName;
      } catch {
        // Query params are fine too.
      }
    }
    if (!filePath || !filePath.startsWith(`${userId}/`)) {
      return json({ error: "Certificate not found" }, 404);
    }

    const admin = createClient(supabaseUrl, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: row, error } = await admin.from("certificate_files")
      .select("content_base64, file_type, file_name")
      .eq("file_path", filePath)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!row) return json({ error: "Certificate not found" }, 404);

    const binary = atob(row.content_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    const safeName = (fileName || row.file_name || "certificate").replace(/["\\\r\n]/g, "_");
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "X-File-Type": row.file_type,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return json({ ok: false, error: formatError(err) }, 500);
  }
});
