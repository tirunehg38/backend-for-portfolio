import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
  .max(120);

export const journeyPayloadSchema = z.object({
  slug: slugSchema.optional(),
  milestoneLabel: z.string().trim().max(80).optional().default(""),
  status: z.string().trim().min(1).max(60).optional().default("COMPLETED"),
  dateLabel: z.string().trim().max(80).optional().default(""),
  iconKey: z.string().trim().min(1).max(60).optional().default("code"),
  tone: z
    .enum(["slate", "coral", "indigo", "emerald", "amber", "rose"])
    .optional()
    .default("slate"),
  eyebrow: z.string().trim().max(140).optional().default(""),
  title: z.string().trim().min(1, "Milestone title is required").max(200),
  paragraphs: z.array(z.string().trim().min(1).max(2000)).max(15).optional().default([]),
  projects: z.array(z.string().trim().min(1).max(400)).max(20).optional().default([]),
  technologies: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  displayOrder: z.number().int().min(0).max(10000).optional(),
  isVisible: z.boolean().optional().default(true),
});

export const reorderJourneySchema = z.object({
  orderedIds: z
    .array(z.string().uuid("Each milestone ID must be a valid UUID"))
    .min(1, "At least one milestone ID is required"),
});
