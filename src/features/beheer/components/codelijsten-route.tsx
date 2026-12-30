import { unstable_rethrow } from "next/navigation";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { AppShell } from "@/components/layout/app-shell";
import { getCodeLists } from "@/features/beheer/api";
import { CodeListPage } from "@/features/beheer/components/code-list-page";

const categories = [
  { key: "klant-verkoop", label: "Klant & Verkoop" },
  { key: "artikelen-projecten", label: "Artikelen & Projecten" },
  { key: "voorwaarden", label: "Voorwaarden & Statussen" },
  { key: "kleur-lak", label: "Kleur & Lak" },
];

export async function CodelijstenRoute({ initialCategory }: { initialCategory?: string }) {
  let data;
  try {
    data = await getCodeLists();
  } catch (error) {
    unstable_rethrow(error);
    return <ApiErrorMessage error={error} pageName="de codelijsten" />;
  }

  return (
    <AppShell>
      <CodeListPage lists={data.lijsten} categories={categories} initialCategory={initialCategory} />
    </AppShell>
  );
}
