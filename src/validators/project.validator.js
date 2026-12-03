import { z } from "zod";

const optionalUrlSchema = z.preprocess(
  (raw) => {
    if (raw === undefined || raw === null) return "";
    const trimmed = String(raw).trim();
    if (!trimmed) return "";
    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
    return hasScheme ? trimmed : `https://${trimmed}`;
  },
  z
    .string()
    .max(500)
    .refine(
      (val) => !val || /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(val) || /^https?:\/\/localhost(:\d+)?(\/.*)?$/i.test(val),
      "URL must be a valid http:// or https:// address"
    )
);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
  .max(140);

export const projectPayloadSchema = z.object({
  title: z.string().trim().min(1, "Project title is required").max(180),
  slug: slugSchema.optional(),
  subtitle: z.string().trim().max(260).optional().default(""),
  category: z.string().trim().min(1, "Category is required").max(80),
  categories: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  featured: z.boolean().optional().default(false),
  published: z.boolean().optional().default(true),
  displayOrder: z.number().int().min(0).max(10000).optional(),
  cardSummary: z.string().trim().max(600).optional().default(""),
  summary: z.string().trim().max(6000).optional().default(""),
  highlights: z.array(z.string().trim().min(1).max(500)).max(20).optional().default([]),
  stack: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  previewTheme: z
    .enum(["campus", "food", "ecommerce", "calculator", "bank"])
    .optional()
    .default("campus"),
  repoUrl: optionalUrlSchema,
  demoUrl: optionalUrlSchema,
});

export const reorderProjectsSchema = z.object({
  orderedIds: z
    .array(z.string().uuid("Each project ID must be a valid UUID"))
    .min(1, "At least one project ID is required"),
});

export const publishProjectSchema = z.object({
  published: z.boolean(),
});

export const featureProjectSchema = z.object({
  featured: z.boolean(),
});

export const projectImageParamsSchema = z.object({
  id: z.string().uuid("Invalid project ID"),
  imageId: z.string().uuid("Invalid image ID"),
});

export const updateProjectImageSchema = z.object({
  altText: z.string().trim().max(300).optional(),
  caption: z.string().trim().max(300).optional(),
  isCover: z.boolean().optional(),
});

export const projectImageUploadMetaSchema = z.object({
  altText: z.string().trim().max(300).optional().default(""),
  caption: z.string().trim().max(300).optional().default(""),
  isCover: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((v) => v === true || v === "true"),
});
