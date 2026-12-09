"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { ErrorState, LoadingState, Notice } from "@/components/ui/feedback";
import { updateWorkspace, type WorkspaceAction } from "@/lib/preview/reducer";
import type { Workspace } from "@/lib/preview/schema";
import { getPreviewWorkspace } from "@/services/preview";

type PreviewState = {
  workspace: Workspace | null;
  loading: boolean;
  error: boolean;
  notice: string;
};
type PreviewContextValue = PreviewState & {
  act: (action: WorkspaceAction, message: string) => void;
  reload: () => void;
};
const PreviewContext = createContext<PreviewContextValue | null>(null);
const initial: PreviewState = {
  workspace: null,
  loading: true,
  error: false,
  notice: "",
};

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PreviewState>(initial);
  const [loadKey, setLoadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getPreviewWorkspace(controller.signal)
      .then((workspace) => {
        if (!controller.signal.aborted)
          setState({ workspace, loading: false, error: false, notice: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setState({
            workspace: null,
            loading: false,
            error: true,
            notice: "",
          });
      });
    return () => controller.abort();
  }, [loadKey]);

  function act(action: WorkspaceAction, message: string) {
    setState((previous) =>
      previous.workspace
        ? {
            ...previous,
            workspace: updateWorkspace(previous.workspace, action),
            notice: message,
          }
        : previous,
    );
  }
  function reload() {
    setState(initial);
    setLoadKey((previous) => previous + 1);
  }

  return (
    <PreviewContext.Provider value={{ ...state, act, reload }}>
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreview() {
  const context = useContext(PreviewContext);
  if (!context) throw new Error("Preview components require PreviewProvider.");
  return context;
}

export function useWorkspace() {
  const context = usePreview();
  if (!context.workspace)
    throw new Error("Workspace content must render inside PreviewBoundary.");
  return { ...context, workspace: context.workspace };
}

export function PreviewBoundary({ children }: { children: React.ReactNode }) {
  const { loading, error, workspace, reload, notice } = usePreview();
  if (loading) return <LoadingState />;
  if (error || !workspace) return <ErrorState retry={reload} />;
  return (
    <>
      {notice && (
        <div className="workspace-feedback">
          <Notice live>{notice}</Notice>
        </div>
      )}
      {children}
    </>
  );
}
