import { unstable_rethrow } from "next/navigation";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { AppShell } from "@/components/layout/app-shell";
import { GebruikersPage } from "@/features/gebruikers/components/gebruikers-page";
import { getGebruikers } from "@/lib/api-client";

export default async function GebruikersRoute() {
  let items;
  try {
    items = await getGebruikers();
  } catch (error) {
    unstable_rethrow(error);
    return <ApiErrorMessage error={error} pageName="de gebruikerslijst" />;
  }

  return (
    <AppShell>
      <GebruikersPage items={items} />
    </AppShell>
  );
}
