import { apiBaseUrlSchema } from "@/lib/validation";

export function resolveApiBaseUrl(
  value: string | undefined,
  browserHostname?: string,
): string {
  const localHostname = browserHostname === "localhost" ? "localhost" : "127.0.0.1";
  const result = apiBaseUrlSchema.safeParse(
    value ?? `http://${localHostname}:8000/api/v1`,
  );
  if (!result.success) {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must be an absolute HTTP(S) URL without credentials, a query, or a fragment.",
    );
  }
  return result.data;
}

export const apiBaseUrl = resolveApiBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL,
  typeof window === "undefined" ? undefined : window.location.hostname,
);

export function resolveInternalApiBaseUrl(value: string | undefined): string {
  const result = apiBaseUrlSchema.safeParse(value ?? apiBaseUrl);
  if (!result.success) {
    throw new Error(
      "INTERNAL_API_BASE_URL must be an absolute HTTP(S) URL without credentials, a query, or a fragment.",
    );
  }
  return result.data;
}
