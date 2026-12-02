import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
  .max(120);

export const skillPayloadSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required").max(140),
  slug: slugSchema.optional(),
  iconKey: z.string().trim().min(1).max(60).optional().default("code"),
  category: z.string().trim().min(1, "Category is required").max(80),
  skillType: z.enum(["marquee", "competency", "both"]).optional().default("both"),
  proficiency: z.number().int().min(0).max(100).optional().default(75),
  accent: z.enum(["peach", "coral", "emerald"]).optional().default("peach"),
  displayOrder: z.number().int().min(0).max(10000).optional(),
  isVisible: z.boolean().optional().default(true),
});

export const reorderSkillsSchema = z.object({
  orderedIds: z
    .array(z.string().uuid("Each skill ID must be a valid UUID"))
    .min(1, "At least one skill ID is required"),
});
