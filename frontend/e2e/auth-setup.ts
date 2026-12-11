import { mkdir } from "node:fs/promises";
import { request } from "@playwright/test";
import { testTLS } from "./environment";

export default async function setup() {
  await mkdir("playwright/.auth", { recursive: true });
  const api = process.env.E2E_API_BASE_URL ?? "http://127.0.0.1:8001/api/v1";
  const origin = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001";
  for (const role of [
    "member",
    "moderator",
    "admin",
    "profile",
    "second",
    "otheradmin",
  ]) {
    const client = await request.newContext({
      ...testTLS,
      extraHTTPHeaders: { Origin: origin },
    });
    const response = await client.post(api + "/auth/login", {
      data: {
        email: role + "@browser.safeguard.test",
        password: "Browser testing passphrase only.",
      },
    });
    if (!response.ok())
      throw new Error(`Browser test sign-in failed: ${response.status()}`);
    await client.storageState({ path: `playwright/.auth/${role}.json` });
    await client.dispose();
  }
}
