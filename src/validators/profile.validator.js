import { z } from "zod";

const heroStatSchema = z.object({
  value: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  tone: z.enum(["light", "peach", "coral"]).optional().default("light"),
});

const resumeHighlightSchema = z.object({
  id: z.string().trim().min(1).max(80),
  eyebrow: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(140),
  subtitle: z.string().trim().max(240).optional().default(""),
  iconKey: z.string().trim().min(1).max(60).optional().default("graduation"),
  accent: z.enum(["coral", "peach"]).optional().default("coral"),
});

const optionalLinkOrEmpty = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val) || val.startsWith("/"),
    "Must be an http(s) URL or root-relative path"
  )
  .optional()
  .default("");

export const profileUpdateSchema = z.object({
  brand: z.string().trim().min(1).max(80),
  brandPrimary: z.string().trim().min(1).max(60),
  brandAccent: z.string().trim().max(20).optional().default(""),
  initials: z.string().trim().min(1).max(10),
  name: z.string().trim().min(1).max(120),
  shortName: z.string().trim().max(60).optional().default(""),
  role: z.string().trim().min(1).max(120),
  eyebrow: z.string().trim().max(120).optional().default(""),
  greetingPrefix: z.string().trim().max(80).optional().default("Hello, I'm"),
  greetingName: z.string().trim().min(1).max(80),
  headline: z.string().trim().max(160).optional().default(""),
  summary: z.string().trim().min(1, "Introduction summary is required").max(2000),
  primaryCtaLabel: z.string().trim().min(1).max(80),
  primaryCtaHref: z.string().trim().min(1).max(120).optional().default("#projects"),
  secondaryCtaLabel: z.string().trim().min(1).max(80),
  secondaryCtaHref: z.string().trim().min(1).max(120).optional().default("#contact"),
  photoUrl: optionalLinkOrEmpty,
  qrCodeUrl: optionalLinkOrEmpty,
  lanyardTag: z.string().trim().max(120).optional().default(""),
  badgeNumber: z.string().trim().max(32).optional().default("#01"),
  badgeIssuedText: z.string().trim().max(120).optional().default(""),
  badgeHint: z.string().trim().max(160).optional().default(""),
  heroStats: z.array(heroStatSchema).max(6).optional().default([]),
  phone: z.string().trim().max(60).optional().default(""),
  email: z.string().trim().email("Valid email required").or(z.literal("")).optional().default(""),
  location: z.string().trim().max(160).optional().default(""),
  availability: z.string().trim().max(160).optional().default(""),
});

export const resumeUpdateSchema = z.object({
  resumeUrl: optionalLinkOrEmpty,
  resumeFileName: z.string().trim().min(1).max(255).optional().default("Resume.pdf"),
  resumeFileSize: z.string().trim().max(60).optional().default(""),
  resumeVisible: z.boolean().optional().default(true),
  resumeCtaHeading: z.string().trim().min(1).max(200),
  resumeCtaDescription: z.string().trim().max(1000).optional().default(""),
  resumeHighlights: z.array(resumeHighlightSchema).max(6).optional().default([]),
});
