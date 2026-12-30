import { CodelijstenRoute } from "@/features/beheer/components/codelijsten-route";
import { financieelCategory } from "@/features/beheer/financieel";

export default function FinancieelPage() {
  return <CodelijstenRoute initialCategory={financieelCategory.key} />;
}
