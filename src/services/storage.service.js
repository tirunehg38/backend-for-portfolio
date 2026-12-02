import crypto from "node:crypto";
import path from "node:path";
import {
  getStorageBucketName,
  getSupabaseAdmin,
} from "../config/supabase.js";
import { AppError } from "../utils/AppError.js";

export async function uploadToStorage({ folder, fileBuffer, originalName, contentType }) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new AppError(
      503,
      "Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.",
      null,
      "STORAGE_NOT_CONFIGURED"
    );
  }

  const bucket = getStorageBucketName();
  const ext = path.extname(originalName || "").toLowerCase();
  const safeExt = /^[a-z0-9.]+$/.test(ext) ? ext : "";
  const fileKey = `${folder}/${Date.now()}-${crypto.randomBytes(8).toString("hex")}${safeExt}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(fileKey, fileBuffer, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new AppError(502, `Storage upload failed: ${error.message}`, null, "STORAGE_UPLOAD_ERROR");
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(fileKey);

  return {
    storagePath: fileKey,
    publicUrl: data.publicUrl,
  };
}

export async function deleteFromStorage(storagePath) {
  if (!storagePath) return;
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  const bucket = getStorageBucketName();
  const { error } = await supabase.storage.from(bucket).remove([storagePath]);
  if (error) {
    console.warn(`Failed to delete storage object ${storagePath}:`, error.message);
  }
}
