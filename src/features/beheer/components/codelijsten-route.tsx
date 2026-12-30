import { unstable_rethrow } from "next/navigation";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { getCodeLists } from "@/features/beheer/api";
import { CodeListPage } from "@/features/beheer/components/code-list-page";
import { financieelCategory, financieelGeenLeesrecht } from "@/features/beheer/financieel";
import { ApiError } from "@/lib/api-client";

const categories = [
  { key: "klant-verkoop", label: "Klant & Verkoop" },
  { key: "artikelen-projecten", label: "Artikelen & Projecten" },
  { key: "voorwaarden", label: "Voorwaarden & Statussen" },
  { key: "kleur-lak", label: "Kleur & Lak" },
];

const optionalCategories = [
  financieelCategory,
  { key: "regio-talen", label: "Regio & Talen" },
  { key: "documentteksten", label: "Documentteksten" },
  { key: "sikta", label: "Sikta-stamdata" },
];

export async function CodelijstenRoute({ initialCategory }: { initialCategory?: string }) {
  const isFinancieel = initialCategory === financieelCategory.key;
  let data;
  try {
    data = await getCodeLists();
  } catch (error) {
    unstable_rethrow(error);
    if (isFinancieel && error instanceof ApiError && error.status === 403) {
      return (
        <AppShell>
          <PageHeader section="Beheer" title={financieelCategory.label} />
          <p role="alert" className="text-sm text-destructive">{financieelGeenLeesrecht}</p>
        </AppShell>
      );
    }
    return <ApiErrorMessage error={error} pageName="de codelijsten" />;
  }

  const visibleCategories = [...categories, ...optionalCategories.filter(({ key }) =>
    key === initialCategory || data.lijsten.some((list) => list.category === key),
  )];

  return (
    <AppShell>
      <CodeListPage lists={data.lijsten} categories={visibleCategories} initialCategory={initialCategory}
        title={optionalCategories.find(({ key }) => key === initialCategory)?.label} />
    </AppShell>
  );
}
