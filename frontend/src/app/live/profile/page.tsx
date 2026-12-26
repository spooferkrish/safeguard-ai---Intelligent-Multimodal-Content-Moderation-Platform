import { LiveProfile } from "@/components/live/profile";
import { ProtectedPage } from "@/lib/auth-server";
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ google_error?: string }>;
}) {
  const { google_error } = await searchParams;
  return (
    <ProtectedPage>
      <LiveProfile
        googleError={
          typeof google_error === "string" ? google_error : undefined
        }
      />
    </ProtectedPage>
  );
}
