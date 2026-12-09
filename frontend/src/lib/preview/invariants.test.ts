import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { updateWorkspace } from "./reducer";
import { workspaceSchema } from "./schema";
import { highestSeverity, submissionTotals } from "./selectors";

const fixture = workspaceSchema.parse(
  JSON.parse(
    readFileSync(
      new URL("../../../public/preview/workspace.json", import.meta.url),
      "utf8",
    ),
  ),
);

describe("sample workspace contracts and edit invariants", () => {
  it("rejects real-mode claims, duplicate identifiers, malformed dates and unsafe image sources", () => {
    expect(
      workspaceSchema.safeParse({ ...fixture, kind: "live" }).success,
    ).toBe(false);
    expect(
      workspaceSchema.safeParse({
        ...fixture,
        submissions: [...fixture.submissions, fixture.submissions[0]],
      }).success,
    ).toBe(false);
    expect(
      workspaceSchema.safeParse({
        ...fixture,
        users: [...fixture.users, fixture.users[0]],
      }).success,
    ).toBe(false);
    expect(
      workspaceSchema.safeParse({
        ...fixture,
        period: { start: "2026-12-07", end: "2026-12-01" },
      }).success,
    ).toBe(false);
    expect(
      workspaceSchema.safeParse({
        ...fixture,
        submissions: [
          {
            ...fixture.submissions[3],
            image: "https://untrusted.example/tracker.png",
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      workspaceSchema.safeParse({
        ...fixture,
        submissions: [
          { ...fixture.submissions[0], severities: { hate: "none" } },
        ],
      }).success,
    ).toBe(false);
  });
  it("keeps profile identity consistent with its corresponding user record", () => {
    const profile = {
      ...fixture.profile,
      name: "Maya Jayasuriya",
      email: "maya.j@safeguard.example",
    };
    const changed = updateWorkspace(fixture, { type: "save-profile", profile });
    expect(changed.users.find((user) => user.id === profile.userId)?.name).toBe(
      profile.name,
    );
    const user = {
      ...changed.users[0],
      name: "Maya Fernando",
      email: "maya.f@safeguard.example",
    };
    const edited = updateWorkspace(changed, { type: "save-user", user });
    expect(edited.profile.name).toBe(user.name);
    expect(edited.profile.email).toBe(user.email);
    expect(edited.users).toHaveLength(fixture.users.length);
  });
  it("adds a sample user without changing moderation records", () => {
    const changed = updateWorkspace(fixture, {
      type: "save-user",
      user: {
        id: "new-user",
        name: "New Reviewer",
        email: "reviewer@safeguard.example",
        role: "moderator",
        active: true,
      },
    });
    expect(changed.users).toHaveLength(fixture.users.length + 1);
    expect(changed.submissions).toBe(fixture.submissions);
  });
  it("saves sample policy values without inventing a policy-engine decision", () => {
    const changed = updateWorkspace(fixture, {
      type: "save-policy",
      policy: { ...fixture.policy, requireHumanReview: false },
    });
    expect(changed.policy.requireHumanReview).toBe(false);
    expect(changed.submissions).toBe(fixture.submissions);
    expect(submissionTotals(changed.submissions)).toEqual(
      submissionTotals(fixture.submissions),
    );
  });
  it("rejects decisions for unknown or already resolved samples", () => {
    expect(
      updateWorkspace(fixture, {
        type: "review",
        id: "missing",
        outcome: "approved",
        note: "",
        occurredAt: "2026-12-10T00:00:00Z",
      }),
    ).toBe(fixture);
    expect(
      updateWorkspace(fixture, {
        type: "review",
        id: "SG-1001",
        outcome: "blocked",
        note: "",
        occurredAt: "2026-12-10T00:00:00Z",
      }),
    ).toBe(fixture);
    expect(highestSeverity(fixture.submissions[0])).toBe("none");
    expect(highestSeverity(fixture.submissions[2])).toBe("high");
  });
});
