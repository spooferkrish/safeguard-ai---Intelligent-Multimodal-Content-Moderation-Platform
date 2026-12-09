import { z } from "zod";

export type AuthMode = "login" | "register" | "forgot";
export function authFormSchema(mode: AuthMode) {
  return z
    .object({
      name: z.string(),
      email: z.email("Enter a valid email address.").max(254),
      password: z.string(),
      confirmPassword: z.string(),
    })
    .superRefine((values, context) => {
      if (mode === "register" && values.name.trim().length < 2)
        context.addIssue({
          code: "custom",
          path: ["name"],
          message: "Enter your name.",
        });
      if (values.name.length > 80)
        context.addIssue({
          code: "custom",
          path: ["name"],
          message: "Use no more than 80 characters.",
        });
      if (mode !== "forgot" && !values.password.length)
        context.addIssue({
          code: "custom",
          path: ["password"],
          message: "Enter a sample password.",
        });
      if (mode === "register" && values.password.length < 12)
        context.addIssue({
          code: "custom",
          path: ["password"],
          message: "Use at least 12 characters.",
        });
      if (values.password.length > 128)
        context.addIssue({
          code: "custom",
          path: ["password"],
          message: "Use no more than 128 characters.",
        });
      if (mode === "register" && values.password !== values.confirmPassword)
        context.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "Passwords must match.",
        });
    });
}
export const textSubmissionSchema = z.object({
  content: z
    .string()
    .refine((value) => value.trim().length > 0, "Enter some text to prepare.")
    .refine(
      (value) => Array.from(value).length <= 5000,
      "Keep your text within 5,000 characters.",
    ),
});
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const imageFileSchema = z
  .custom<File>(
    (value) => typeof File !== "undefined" && value instanceof File,
    "Choose an image file.",
  )
  .refine((file) => file.size > 0, "The file is empty.")
  .refine(
    (file) => file.size <= MAX_IMAGE_SIZE,
    "Choose an image no larger than 5 MiB.",
  )
  .refine(
    (file) => ["image/png", "image/jpeg"].includes(file.type),
    "Choose a PNG or JPEG image.",
  );
