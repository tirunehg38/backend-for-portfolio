import { z } from "zod";

export const contactSubmitSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter your name.")
    .max(120, "Name cannot exceed 120 characters."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(255),
  subject: z
    .string()
    .trim()
    .min(1, "Please enter a subject.")
    .max(200, "Subject cannot exceed 200 characters."),
  message: z
    .string()
    .trim()
    .min(10, "Please enter a message (at least 10 characters).")
    .max(5000, "Message cannot exceed 5000 characters."),
  honeypot: z.string().max(200).optional().default(""),
});

export const messageStatusSchema = z.object({
  status: z.enum(["unread", "read", "archived"]),
});
