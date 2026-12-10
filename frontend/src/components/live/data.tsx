import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";

export function DataState({
  loading,
  error,
  reload,
}: {
  loading: boolean;
  error: string;
  reload: () => void;
}) {
  if (loading) return <Notice live>Loading saved records…</Notice>;
  if (error)
    return (
      <div className="stack">
        <Notice error>{error}</Notice>
        <Button variant="secondary" onClick={reload}>
          Retry loading
        </Button>
      </div>
    );
  return null;
}
