import type { Policy, PreviewUser, Profile, Workspace } from "./schema";

export type WorkspaceAction =
  | {
      type: "review";
      id: string;
      outcome: "approved" | "blocked";
      note: string;
      occurredAt: string;
    }
  | { type: "accept-rewrite"; id: string }
  | { type: "save-user"; user: PreviewUser }
  | { type: "save-policy"; policy: Policy }
  | { type: "save-profile"; profile: Profile };

export function updateWorkspace(
  state: Workspace,
  action: WorkspaceAction,
): Workspace {
  switch (action.type) {
    case "review": {
      const item = state.submissions.find((entry) => entry.id === action.id);
      if (!item || item.outcome !== "review") return state;
      return {
        ...state,
        submissions: state.submissions.map((entry) =>
          entry.id === action.id
            ? { ...entry, outcome: action.outcome, reviewNote: action.note }
            : entry,
        ),
        activities: [
          {
            id: `review-${action.id}-${action.occurredAt}`,
            submissionId: action.id,
            title: item.title,
            description: `Marked ${action.outcome} in this preview.`,
            occurredAt: action.occurredAt,
          },
          ...state.activities,
        ],
      };
    }
    case "accept-rewrite":
      return {
        ...state,
        submissions: state.submissions.map((item) =>
          item.id === action.id && item.rewrite
            ? { ...item, rewrite: { ...item.rewrite, accepted: true } }
            : item,
        ),
      };
    case "save-user":
      return {
        ...state,
        users: state.users.some((user) => user.id === action.user.id)
          ? state.users.map((user) =>
              user.id === action.user.id ? action.user : user,
            )
          : [...state.users, action.user],
        profile:
          state.profile.userId === action.user.id
            ? {
                ...state.profile,
                name: action.user.name,
                email: action.user.email,
              }
            : state.profile,
      };
    case "save-policy":
      return { ...state, policy: action.policy };
    case "save-profile":
      return {
        ...state,
        profile: action.profile,
        users: state.users.map((user) =>
          user.id === action.profile.userId
            ? {
                ...user,
                name: action.profile.name,
                email: action.profile.email,
              }
            : user,
        ),
      };
  }
}
