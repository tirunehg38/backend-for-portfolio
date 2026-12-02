import crypto from "node:crypto";
import { query } from "../database/pool.js";
import { AppError } from "../utils/AppError.js";
import { sendContactNotificationEmail } from "./email.service.js";

export function mapMessageRow(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status,
    readAt: row.read_at ?? null,
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function hashClientIp(ip) {
  if (!ip) return "";
  return crypto.createHash("sha256").update(String(ip)).digest("hex");
}

export async function submitContactMessage(
  payload,
  {
    ip = "",
    userAgent = "",
    dbQuery = query,
    notifyByEmail = sendContactNotificationEmail,
  } = {}
) {
  if (payload.honeypot && payload.honeypot.trim().length > 0) {
    return { ignored: true };
  }

  const ipHash = hashClientIp(ip);
  const safeUa = String(userAgent || "").slice(0, 300);

  const { rows } = await dbQuery(
    `INSERT INTO contact_messages (
      name, email, subject, message, status, ip_hash, user_agent
    ) VALUES ($1, $2, $3, $4, 'unread', $5, $6)
    RETURNING *`,
    [
      payload.name.trim(),
      payload.email.trim(),
      payload.subject.trim(),
      payload.message.trim(),
      ipHash,
      safeUa,
    ]
  );

  const savedMessage = mapMessageRow(rows[0]);

  try {
    await notifyByEmail(savedMessage);
  } catch (err) {
    console.warn("Contact email notification failed:", err.message);
  }

  return {
    ignored: false,
    message: savedMessage,
  };
}

export async function listContactMessages(
  { status = "all", search = "" } = {},
  { dbQuery = query } = {}
) {
  const conditions = [];
  const params = [];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(name ILIKE $${params.length} OR email ILIKE $${params.length} OR subject ILIKE $${params.length} OR message ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await dbQuery(
    `SELECT * FROM contact_messages ${whereClause} ORDER BY created_at DESC`,
    params
  );

  return rows.map(mapMessageRow);
}

export async function updateContactMessageStatus(
  id,
  status,
  { dbQuery = query } = {}
) {
  const { rows } = await dbQuery(
    `UPDATE contact_messages
     SET status = $1::varchar,
         read_at = CASE
           WHEN $1::varchar = 'read' AND read_at IS NULL THEN NOW()
           WHEN $1::varchar = 'unread' THEN NULL
           ELSE read_at
         END,
         archived_at = CASE
           WHEN $1::varchar = 'archived' THEN NOW()
           ELSE NULL
         END
     WHERE id = $2
     RETURNING *`,
    [status, id]
  );

  if (!rows.length) {
    throw new AppError(404, "Message not found", null, "MESSAGE_NOT_FOUND");
  }

  return mapMessageRow(rows[0]);
}

export async function deleteContactMessage(id, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    "DELETE FROM contact_messages WHERE id = $1 RETURNING id",
    [id]
  );
  if (!rows.length) {
    throw new AppError(404, "Message not found", null, "MESSAGE_NOT_FOUND");
  }
  return { deletedId: id };
}
