import { z } from "zod";

const optionalUrlOrEmpty = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val) || val.startsWith("/"),
    "Must be an http(s) URL or root-relative path"
  )
  .optional()
  .default("");

const navLabelSchema = z.object({
  key: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  href: z.string().trim().min(1).max(120),
});

export const siteSettingsUpdateSchema = z.object({
  siteTitle: z.string().trim().min(1, "Site title is required").max(180),
  metaDescription: z.string().trim().max(500).optional().default(""),
  ogImageUrl: optionalUrlOrEmpty,
  footerText: z.string().trim().max(240).optional().default(""),
  footerSubtext: z.string().trim().max(240).optional().default(""),
  contactEmail: z
    .string()
    .trim()
    .email("Valid contact email required")
    .or(z.literal(""))
    .optional()
    .default(""),
  sectionVisibility: z
    .object({
      hero: z.boolean(),
      skills: z.boolean(),
      projects: z.boolean(),
      journey: z.boolean(),
      resume: z.boolean(),
      contact: z.boolean(),
    })
    .optional(),
  navigationLabels: z.array(navLabelSchema).max(12).optional(),
  sectionMeta: z.record(z.any()).optional(),
});

export const socialLinkPayloadSchema = z.object({
  platform: z.string().trim().min(1, "Platform is required").max(60),
  label: z.string().trim().min(1, "Label is required").max(100),
  handle: z.string().trim().max(120).optional().default(""),
  url: z
    .string()
    .trim()
    .url("Please provide a valid http(s) URL")
    .refine((val) => /^https?:\/\//i.test(val), "URL must start with http:// or https://"),
  iconKey: z.string().trim().min(1).max(60).optional().default("link"),
  placement: z.enum(["navbar", "hero", "footer", "all"]).optional().default("all"),
  displayOrder: z.number().int().min(0).max(10000).optional(),
  isVisible: z.boolean().optional().default(true),
});
