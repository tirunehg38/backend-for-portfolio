import multer from "multer";
import { AppError } from "../utils/AppError.js";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_PDF_MIME_TYPES = new Set(["application/pdf"]);

export function hasValidImageSignature(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;

  // JPEG: FF D8 FF
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  // PNG: 89 50 4E 47
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  // GIF: GIF87a or GIF89a
  if (mimeType === "image/gif") {
    return buffer.subarray(0, 3).toString("ascii") === "GIF";
  }
  // WebP: RIFF....WEBP
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function hasValidPdfSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          "Only JPEG, PNG, WebP, and GIF images are allowed.",
          null,
          "INVALID_FILE_TYPE"
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const uploadPdfMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const isPdfMime = ALLOWED_PDF_MIME_TYPES.has(file.mimetype);
    const isPdfName = file.originalname?.toLowerCase().endsWith(".pdf");
    if (!isPdfMime && !isPdfName) {
      cb(
        new AppError(
          400,
          "Only PDF documents (.pdf) are allowed.",
          null,
          "INVALID_FILE_TYPE"
        )
      );
      return;
    }
    cb(null, true);
  },
});
