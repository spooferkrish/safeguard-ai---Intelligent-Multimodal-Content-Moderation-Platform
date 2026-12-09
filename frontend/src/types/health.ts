import type { z } from "zod";

import type { healthSchema, readySchema } from "@/lib/validation";

export type HealthResponse = z.infer<typeof healthSchema>;
export type ReadyResponse = z.infer<typeof readySchema>;

export type ServiceCheck = {
  state: "checking" | "available" | "unavailable" | "unknown";
  detail: string;
};

export type ConnectionStatus = {
  backend: ServiceCheck;
  database: ServiceCheck;
  isChecking: boolean;
  checkedAt: Date | null;
};
