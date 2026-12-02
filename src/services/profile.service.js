import { defaultProfile } from "../database/defaultData.js";
import { query } from "../database/pool.js";
import {
  hasValidImageSignature,
  hasValidPdfSignature,
} from "../middleware/upload.middleware.js";
import { AppError } from "../utils/AppError.js";
import { deleteFromStorage, uploadToStorage } from "./storage.service.js";

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function mapProfileRow(row) {
  const src = row || defaultProfile;
  return {
    brand: src.brand,
    brandPrimary: src.brand_primary,
    brandAccent: src.brand_accent,
    initials: src.initials,
    name: src.name,
    shortName: src.short_name,
    role: src.role,
    eyebrow: src.eyebrow,
    greetingPrefix: src.greeting_prefix,
    greetingName: src.greeting_name,
    headline: src.headline,
    summary: src.summary,
    primaryCtaLabel: src.primary_cta_label,
    primaryCtaHref: src.primary_cta_href,
    secondaryCtaLabel: src.secondary_cta_label,
    secondaryCtaHref: src.secondary_cta_href,
    photo: src.photo_url,
    photoUrl: src.photo_url,
    photoStoragePath: src.photo_storage_path || "",
    qrCode: src.qr_code_url,
    qrCodeUrl: src.qr_code_url,
    lanyardTag: src.lanyard_tag,
    badgeNumber: src.badge_number,
    badgeIssuedText: src.badge_issued_text,
    badgeHint: src.badge_hint,
    heroStats: Array.isArray(src.hero_stats) ? src.hero_stats : [],
    phone: src.phone || "",
    email: src.email || "",
    location: src.location || "",
    availability: src.availability || "",
    resumeUrl: src.resume_url || "",
    resumeStoragePath: src.resume_storage_path || "",
    resumeFileName: src.resume_file_name || "Resume.pdf",
    resumeFileSize: src.resume_file_size || "",
    resumeVisible: src.resume_visible !== false,
    resumeCtaHeading: src.resume_cta_heading || "",
    resumeCtaDescription: src.resume_cta_description || "",
    resumeHighlights: Array.isArray(src.resume_highlights)
      ? src.resume_highlights
      : [],
    updatedAt: src.updated_at ?? null,
  };
}

export async function getProfile({ dbQuery = query } = {}) {
  const { rows } = await dbQuery("SELECT * FROM profile WHERE id = 1 LIMIT 1");
  return mapProfileRow(rows[0] || defaultProfile);
}

export async function updateProfile(payload, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    `INSERT INTO profile (
      id, brand, brand_primary, brand_accent, initials, name, short_name, role,
      eyebrow, greeting_prefix, greeting_name, headline, summary,
      primary_cta_label, primary_cta_href, secondary_cta_label, secondary_cta_href,
      photo_url, qr_code_url, lanyard_tag, badge_number, badge_issued_text,
      badge_hint, hero_stats, phone, email, location, availability
    ) VALUES (
      1, $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11, $12,
      $13, $14, $15, $16,
      $17, $18, $19, $20, $21,
      $22, $23::jsonb, $24, $25, $26, $27
    )
    ON CONFLICT (id) DO UPDATE SET
      brand = EXCLUDED.brand,
      brand_primary = EXCLUDED.brand_primary,
      brand_accent = EXCLUDED.brand_accent,
      initials = EXCLUDED.initials,
      name = EXCLUDED.name,
      short_name = EXCLUDED.short_name,
      role = EXCLUDED.role,
      eyebrow = EXCLUDED.eyebrow,
      greeting_prefix = EXCLUDED.greeting_prefix,
      greeting_name = EXCLUDED.greeting_name,
      headline = EXCLUDED.headline,
      summary = EXCLUDED.summary,
      primary_cta_label = EXCLUDED.primary_cta_label,
      primary_cta_href = EXCLUDED.primary_cta_href,
      secondary_cta_label = EXCLUDED.secondary_cta_label,
      secondary_cta_href = EXCLUDED.secondary_cta_href,
      photo_url = CASE WHEN EXCLUDED.photo_url <> '' THEN EXCLUDED.photo_url ELSE profile.photo_url END,
      qr_code_url = CASE WHEN EXCLUDED.qr_code_url <> '' THEN EXCLUDED.qr_code_url ELSE profile.qr_code_url END,
      lanyard_tag = EXCLUDED.lanyard_tag,
      badge_number = EXCLUDED.badge_number,
      badge_issued_text = EXCLUDED.badge_issued_text,
      badge_hint = EXCLUDED.badge_hint,
      hero_stats = EXCLUDED.hero_stats,
      phone = EXCLUDED.phone,
      email = EXCLUDED.email,
      location = EXCLUDED.location,
      availability = EXCLUDED.availability
    RETURNING *`,
    [
      payload.brand,
      payload.brandPrimary,
      payload.brandAccent || "",
      payload.initials,
      payload.name,
      payload.shortName || "",
      payload.role,
      payload.eyebrow || "",
      payload.greetingPrefix || "Hello, I'm",
      payload.greetingName,
      payload.headline || payload.role,
      payload.summary,
      payload.primaryCtaLabel,
      payload.primaryCtaHref || "#projects",
      payload.secondaryCtaLabel,
      payload.secondaryCtaHref || "#contact",
      payload.photoUrl || defaultProfile.photo_url,
      payload.qrCodeUrl || defaultProfile.qr_code_url,
      payload.lanyardTag || "",
      payload.badgeNumber || "#01",
      payload.badgeIssuedText || "",
      payload.badgeHint || "",
      JSON.stringify(payload.heroStats || []),
      payload.phone || "",
      payload.email || "",
      payload.location || "",
      payload.availability || "",
    ]
  );

  return mapProfileRow(rows[0]);
}

export async function uploadProfilePhoto(
  file,
  {
    dbQuery = query,
    uploadFile = uploadToStorage,
    removeStorage = deleteFromStorage,
  } = {}
) {
  if (!file || !file.buffer) {
    throw new AppError(400, "A profile image file is required", null, "MISSING_FILE");
  }

  if (!hasValidImageSignature(file.buffer, file.mimetype)) {
    throw new AppError(
      400,
      "File content does not match a valid JPEG, PNG, WebP, or GIF image.",
      null,
      "INVALID_IMAGE_SIGNATURE"
    );
  }

  const current = await getProfile({ dbQuery });
  const uploaded = await uploadFile({
    folder: "profile",
    fileBuffer: file.buffer,
    originalName: file.originalname,
    contentType: file.mimetype,
  });

  const { rows } = await dbQuery(
    `UPDATE profile
     SET photo_url = $1,
         photo_storage_path = $2
     WHERE id = 1
     RETURNING *`,
    [uploaded.publicUrl, uploaded.storagePath]
  );

  if (current.photoStoragePath) {
    await removeStorage(current.photoStoragePath);
  }

  return mapProfileRow(rows[0]);
}

export async function getResume({ dbQuery = query } = {}) {
  const profile = await getProfile({ dbQuery });
  return {
    resumeUrl: profile.resumeUrl,
    resumeStoragePath: profile.resumeStoragePath,
    resumeFileName: profile.resumeFileName,
    resumeFileSize: profile.resumeFileSize,
    resumeVisible: profile.resumeVisible,
    resumeCtaHeading: profile.resumeCtaHeading,
    resumeCtaDescription: profile.resumeCtaDescription,
    resumeHighlights: profile.resumeHighlights,
  };
}

export async function updateResume(payload, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    `UPDATE profile
     SET resume_url = $1,
         resume_file_name = $2,
         resume_file_size = $3,
         resume_visible = $4,
         resume_cta_heading = $5,
         resume_cta_description = $6,
         resume_highlights = $7::jsonb
     WHERE id = 1
     RETURNING *`,
    [
      payload.resumeUrl || "",
      payload.resumeFileName || "Resume.pdf",
      payload.resumeFileSize || "",
      Boolean(payload.resumeVisible),
      payload.resumeCtaHeading,
      payload.resumeCtaDescription || "",
      JSON.stringify(payload.resumeHighlights || []),
    ]
  );

  if (!rows.length) {
    throw new AppError(404, "Profile record not initialized", null, "PROFILE_NOT_FOUND");
  }

  return mapProfileRow(rows[0]);
}

export async function uploadResumeFile(
  file,
  {
    dbQuery = query,
    uploadFile = uploadToStorage,
    removeStorage = deleteFromStorage,
  } = {}
) {
  if (!file || !file.buffer) {
    throw new AppError(400, "A PDF file is required", null, "MISSING_FILE");
  }

  if (!hasValidPdfSignature(file.buffer)) {
    throw new AppError(
      400,
      "File content does not appear to be a valid PDF document.",
      null,
      "INVALID_PDF_SIGNATURE"
    );
  }

  const current = await getProfile({ dbQuery });
  const uploaded = await uploadFile({
    folder: "resume",
    fileBuffer: file.buffer,
    originalName: file.originalname || "resume.pdf",
    contentType: "application/pdf",
  });

  const sizeLabel = formatFileSize(file.size || file.buffer.length);
  const fileName = file.originalname || current.resumeFileName || "Resume.pdf";

  const { rows } = await dbQuery(
    `UPDATE profile
     SET resume_url = $1,
         resume_storage_path = $2,
         resume_file_name = $3,
         resume_file_size = $4
     WHERE id = 1
     RETURNING *`,
    [uploaded.publicUrl, uploaded.storagePath, fileName, sizeLabel]
  );

  if (current.resumeStoragePath) {
    await removeStorage(current.resumeStoragePath);
  }

  return mapProfileRow(rows[0]);
}

export async function removeResumeFile({
  dbQuery = query,
  removeStorage = deleteFromStorage,
} = {}) {
  const current = await getProfile({ dbQuery });

  const { rows } = await dbQuery(
    `UPDATE profile
     SET resume_url = '',
         resume_storage_path = '',
         resume_file_size = ''
     WHERE id = 1
     RETURNING *`
  );

  if (current.resumeStoragePath) {
    await removeStorage(current.resumeStoragePath);
  }

  return mapProfileRow(rows[0]);
}
