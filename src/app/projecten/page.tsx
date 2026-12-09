import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDatum } from "@/lib/format";
import { dossierNumber, getDossierConfig, getProjecten } from "@/lib/api/dossiers";
import { withOverviewContext } from "@/lib/overview-navigation";

export default async function Projecten({ searchParams }: {
  searchParams: Promise<{ page?: string; projectnr?: string; klnr?: string }>;
}) {
  const query = await searchParams;
  const filters = { page: dossierNumber(query.page) ?? 1, projectnr: dossierNumber(query.projectnr), klnr: dossierNumber(query.klnr) };
  function href(page: number) {
    const params = new URLSearchParams({ page: String(page) });
    if (filters.projectnr) params.set("projectnr", String(filters.projectnr));
    if (filters.klnr) params.set("klnr", String(filters.klnr));
    return `/projecten?${params}`;
  }
  const config = await getDossierConfig("project");
  const result = config && await getProjecten(filters);
  return (
    <AppShell>
      <div className="space-y-5">
        <header className="flex items-center justify-between">
          <h1 className="text-[26px] font-bold">Projecten</h1>
          {config?.writesEnabled && <Link href="/projecten/nieuw" className={buttonVariants()}>Nieuw project</Link>}
        </header>
        {!result ? <p>Projectdossiers zijn nog niet beschikbaar op deze backend.</p> : (
          <>
            {!config?.writesEnabled && <p role="note" className="text-muted-foreground">Alleen bekijken · Wijzigingen blijven in LunaV12.</p>}
            <form className="flex flex-wrap items-end gap-3" action="/projecten">
              <label className="text-sm">Projectnummer<Input name="projectnr" type="number" min="1" defaultValue={filters.projectnr} /></label>
              <label className="text-sm">Klantnummer<Input name="klnr" type="number" min="1" defaultValue={filters.klnr} /></label>
              <button className={buttonVariants({ variant: "outline" })}>Zoeken</button>
            </form>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted"><tr>{["Project", "Klant", "Referentie", "Datum", "Fase"].map((label) => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead>
                <tbody>
                  {result.items.map((item) => <tr key={item.projectnr} className="border-b last:border-0">
                    <td className="p-3"><Link className="underline" href={withOverviewContext(`/projecten/${item.projectnr}`, href(filters.page), "/projecten")}>{item.projectnr}</Link></td>
                    <td className="p-3">{item.klnr > 0 ? <Link className="underline" href={`/klanten/${item.klnr}`}>{item.klnr} · {item.naam}</Link> : item.naam}</td>
                    <td className="p-3">{item["u-ref"]}</td><td className="p-3">{formatDatum(item.datum)}</td><td className="p-3">{item.fase} · {item.stempel}</td>
                  </tr>)}
                  {!result.items.length && <tr><td colSpan={5} className="p-3">Geen projecten gevonden.</td></tr>}
                </tbody>
              </table>
            </div>
            <nav className="flex gap-4" aria-label="Projectpagina’s">
              {filters.page > 1 && <Link href={href(filters.page - 1)}>Vorige</Link>}
              {result.hasMore && <Link href={href(filters.page + 1)}>Volgende</Link>}
            </nav>
          </>
        )}
      </div>
    </AppShell>
  );
}
