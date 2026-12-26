import { z } from "zod";

export const roleSchema = z.enum(["user", "moderator", "admin"]);
export type Role = z.infer<typeof roleSchema>;
export const userSchema = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  username: z.string().min(2).max(80),
  email: z.email(),
  role: roleSchema,
  is_active: z.boolean(),
  has_password: z.boolean(),
  google_linked: z.boolean(),
});
export type User = z.infer<typeof userSchema>;

export function roleHome(role: Role): string {
  return role === "admin"
    ? "/live/admin/analytics"
    : role === "moderator"
      ? "/live/reviews"
      : "/live/moderation/text";
}

export function safeReturnPath(
  value: string | null | undefined,
  role: Role,
): string {
  if (!value) return roleHome(role);
  try {
    const url = new URL(value, "https://safeguard.invalid");
    if (
      url.origin === "https://safeguard.invalid" &&
      url.pathname.startsWith("/live/")
    )
      return url.pathname + url.search;
  } catch {
    /* Use the role landing page. */
  }
  return roleHome(role);
}

export const credentialPasswordSchema = z
  .string()
  .min(1, "Enter your password.")
  .refine(
    (value) => Array.from(value).length <= 128,
    "Use no more than 128 characters.",
  );

const password = credentialPasswordSchema
  .refine(
    (value) => Array.from(value).length >= 15,
    "Use at least 15 characters.",
  )

  .refine(
    (value) => value.trim().length > 0 && !value.includes("\0"),
    "Use a nonblank passphrase without null characters.",
  );
export const identitySchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Use at least two characters.")
    .max(80)
    .regex(/^[\x21-\x7e]+$/, "Use ASCII characters without spaces."),
  email: z
    .email("Enter a valid email address.")
    .max(254)
    .transform((value) => value.toLowerCase()),
});
export const registrationSchema = identitySchema
  .extend({ password, confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords must match.",
  });
export const loginSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: credentialPasswordSchema,
});
