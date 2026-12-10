import { z } from "zod";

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
