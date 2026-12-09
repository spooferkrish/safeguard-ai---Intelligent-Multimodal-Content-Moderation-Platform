import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

import { getPreviewWorkspace } from "./preview";

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
it("loads labelled sample data from the frontend origin with shared cancellation and validation", async () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL("../../public/preview/workspace.json", import.meta.url),
      "utf8",
    ),
  );
  fetchMock.mockResolvedValue(Response.json(fixture));
  expect((await getPreviewWorkspace()).kind).toBe("sample");
  expect(fetchMock).toHaveBeenCalledWith(
    "/preview/workspace.json",
    expect.objectContaining({ credentials: "omit", cache: "no-store" }),
  );
});
it("rejects malformed static data through the same sanitized API error", async () => {
  fetchMock.mockResolvedValue(Response.json({ kind: "live", submissions: [] }));
  await expect(getPreviewWorkspace()).rejects.toThrow(
    "The service returned an invalid response.",
  );
});
