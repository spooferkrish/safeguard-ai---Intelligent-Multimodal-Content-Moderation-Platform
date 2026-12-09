import { healthSchema, readySchema } from "@/lib/validation";
import { fetchApi } from "@/services/api";

export function getHealth(signal?: AbortSignal) {
  return fetchApi("/health", healthSchema, signal);
}

export function getReadiness(signal?: AbortSignal) {
  return fetchApi("/ready", readySchema, signal);
}
