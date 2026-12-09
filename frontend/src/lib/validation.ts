import { z } from "zod";

export const healthSchema = z.object({ status: z.literal("ok") });

export const readySchema = z.object({
  status: z.literal("ready"),
  database: z.literal("ok"),
});

export const apiBaseUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      );
    } catch {
      return false;
    }
  })
  .transform((value) => value.replace(/\/+$/, ""));
