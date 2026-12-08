import { notFound } from "next/navigation";
import { TaakDetailView } from "@/features/npp/uitvoering/taak-detail-view";
import { isTaakMode, taakHref } from "@/lib/api/npp-uitvoering";

type Params = { mode: string; bonnr: string; groepnr: string; lijnnr: string };

function id(raw: string, minimum: number) {
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < minimum || value > 2_147_483_647) {
    notFound();
  }
  return value;
}

export default async function TaakPage({ params }: { params: Promise<Params> }) {
  const { mode, bonnr, groepnr, lijnnr } = await params;
  if (!isTaakMode(mode)) notFound();
  const taak = { mode, bonnr: id(bonnr, 1), groepnr: id(groepnr, 0), lijnnr: id(lijnnr, 1) };
  return <TaakDetailView key={taakHref(taak)} taak={taak} />;
}
