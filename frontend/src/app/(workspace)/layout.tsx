import { PreviewProvider } from "@/components/preview/provider";
import { WorkspaceShell } from "@/components/workspace/shell";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PreviewProvider>
      <WorkspaceShell>{children}</WorkspaceShell>
    </PreviewProvider>
  );
}
