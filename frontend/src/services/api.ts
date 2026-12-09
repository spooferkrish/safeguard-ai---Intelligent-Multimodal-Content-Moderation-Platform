import type { z } from "zod";

import { apiBaseUrl } from "@/lib/config";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function fetchJson<T>(
  url: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(5_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "omit",
      signal: requestSignal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new ApiError(
        "The service returned an unsuccessful response.",
        response.status,
      );
    }
    const body: unknown = await response.json().catch(() => {
      throw new ApiError("The service returned an invalid response.");
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError("The service returned an invalid response.");
    }
    return parsed.data;
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timeout.aborted) {
      throw new ApiError("The connection check timed out.");
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError("Could not connect to the service.");
  }
}

export function fetchApi<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  return fetchJson(apiBaseUrl + path, schema, signal);
}
