import { workspaceSchema } from "@/lib/preview/schema";
import { fetchJson } from "@/services/api";

export function getPreviewWorkspace(signal?: AbortSignal) {
  return fetchJson("/preview/workspace.json", workspaceSchema, signal);
}
