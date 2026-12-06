import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .min(5, "Enter a valid email address.")
  .max(200)
  .email("Enter a valid email address.")
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(200, "That password is too long.")
  .refine((value) => /[a-zA-Z]/.test(value) && /\d/.test(value), {
    message: "Include at least one letter and one number.",
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name.").max(80),
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.literal("on", { errorMap: () => ({ message: "Accept the terms to continue." }) }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  headline: z.string().trim().max(120).default(""),
  bio: z.string().trim().max(1200).default(""),
  location: z.string().trim().max(120).default(""),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), {
      message: "Website must start with http:// or https://",
    })
    .default(""),
  open_to: z.string().trim().max(200).default(""),
  visibility: z.enum(["public", "connections", "private"]),
});

export const postSchema = z.object({
  body: z.string().trim().min(2, "Write something first.").max(5000),
  kind: z.enum(["text", "link", "question", "insight"]).default("text"),
  title: z.string().trim().max(160).default(""),
  linkUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), {
      message: "Link must start with http:// or https://",
    })
    .default(""),
  communityId: z.string().trim().max(64).default(""),
});

export const commentSchema = z.object({
  postId: z.string().min(1),
  body: z.string().trim().min(1, "Write a comment.").max(2000),
});

export const messageSchema = z.object({
  conversationId: z.string().min(1),
  body: z.string().trim().min(1, "Write a message.").max(4000),
});

export const opportunitySchema = z.object({
  title: z.string().trim().min(4, "Give the role a title.").max(140),
  type: z.enum([
    "job",
    "internship",
    "freelance",
    "research",
    "mentorship",
    "startup",
    "hackathon",
    "challenge",
  ]),
  description: z.string().trim().min(30, "Describe the opportunity in at least 30 characters.").max(6000),
  location: z.string().trim().max(120).default(""),
  remote: z.boolean().default(false),
  compensation: z.string().trim().max(120).default(""),
  skills: z.string().trim().max(400).default(""),
  deadline: z.string().trim().max(20).default(""),
  organizationId: z.string().trim().max(64).default(""),
});

export const applicationSchema = z.object({
  opportunityId: z.string().min(1),
  coverNote: z.string().trim().max(3000).default(""),
});

export const projectSchema = z.object({
  name: z.string().trim().min(3, "Name the project.").max(120),
  summary: z.string().trim().min(10, "Add a one-line summary.").max(240),
  description: z.string().trim().max(6000).default(""),
  visibility: z.enum(["public", "private"]).default("public"),
  stage: z.string().trim().max(40).default("idea"),
});

export const communitySchema = z.object({
  name: z.string().trim().min(3).max(80),
  tagline: z.string().trim().max(160).default(""),
  description: z.string().trim().max(3000).default(""),
  visibility: z.enum(["public", "private"]).default("public"),
});

export const skillSchema = z.object({
  name: z.string().trim().min(2, "Skill name is too short.").max(60),
  level: z.coerce.number().int().min(1).max(5).default(3),
  evidenceUrl: z
    .string()
    .trim()
    .max(400)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), {
      message: "Evidence must be a URL starting with http(s)://",
    })
    .default(""),
  evidenceNote: z.string().trim().max(400).default(""),
});

export const reportSchema = z.object({
  targetType: z.enum(["post", "user", "comment", "message", "opportunity"]),
  targetId: z.string().min(1),
  reason: z.string().trim().min(8, "Describe the issue in a little more detail.").max(1000),
});

export const assistantSchema = z.object({
  agent: z.enum([
    "personal_assistant",
    "identity",
    "skill_intelligence",
    "networking",
    "opportunity",
    "matching",
    "research",
    "collaboration",
    "career",
    "content",
    "trust_safety",
    "enterprise",
  ]),
  message: z.string().trim().min(2, "Ask the assistant something.").max(4000),
  conversationId: z.string().max(64).optional(),
});

export type FieldErrors = Record<string, string>;

/** Convert a ZodError into a flat field->message map for form rendering. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
