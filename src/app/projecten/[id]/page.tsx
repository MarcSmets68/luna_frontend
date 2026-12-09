import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { DossierForm } from "@/features/dossiers/dossier-form";
import { childFields, headGroups } from "@/features/dossiers/fields";
import { formatDatum } from "@/lib/format";
import { dossierNumber, getDossier, getDossierConfig, type DossierValue } from "@/lib/api/dossiers";
import { overviewReturnHref, withOverviewContext } from "@/lib/overview-navigation";

function display(value: DossierValue | undefined, type?: string) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ja" : "Nee";
  if (type === "date" && typeof value === "string") return formatDatum(value);
  return value;
}

export default async function ProjectDetail({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ bewerken?: string; returnTo?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const nieuw = id === "nieuw";
  const nr = dossierNumber(id);
  const overview = overviewReturnHref(query.returnTo, "/projecten");
  const detailHref = withOverviewContext(`/projecten/${nr}`, overview, "/projecten");
  const [config, dossier] = await Promise.all([getDossierConfig("project"), nr === undefined ? null : getDossier("project", nr)]);
  const editable = Boolean(config?.writesEnabled && (nieuw || dossier?.kop.stempel === "O"));
  const editing = editable && (nieuw || query.bewerken === "1");
  const title = nieuw ? "Nieuw project" : `Project ${id}`;

  return (
    <AppShell>
      <div className="space-y-5">
        <Link href={overview} className={buttonVariants({ variant: "ghost" })}>Terug naar projecten</Link>
        <header className="flex items-center justify-between">
          <h1 className="text-[26px] font-bold">{title}</h1>
          {editable && !editing && <Link href={withOverviewContext(`/projecten/${nr}?bewerken=1`, overview, "/projecten")} className={buttonVariants()}>Bewerken</Link>}
        </header>
        {editing && config ? (
          <DossierForm key={dossier?.version ?? "nieuw"} kind="project" nr={nr}
            initial={dossier ?? { kop: { timing: config.geenTimingDefault } }}
            klantContactEnabled={config.klantContactEnabled} backHref={nieuw ? overview : detailHref} />
        ) : !dossier ? <p>{nieuw ? "Projectwrites zijn uitgeschakeld." : "Project niet gevonden."}</p> : (
          <>
            <p className="text-muted-foreground">{dossier.kop.fase} · Stempel {dossier.kop.stempel}</p>
            <div className="grid gap-4 xl:grid-cols-2">
              {headGroups.project.map(([label, fields]) => (
                <section key={label} className="rounded-lg border bg-card p-4">
                  <h2 className="mb-2 font-semibold">{label}</h2>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {fields.filter(([key]) => key !== "contact-nr" || config?.klantContactEnabled).map(([key, name, type]) => (
                      <div key={key}><dt className="text-xs text-muted-foreground">{name}</dt>
                        <dd className="whitespace-pre-line text-sm">{key === "klnr" && Number(dossier.kop.klnr) > 0
                          ? <Link className="underline" href={`/klanten/${dossier.kop.klnr}`}>{dossier.kop.klnr}</Link>
                          : display(dossier.kop[key], type)}</dd></div>
                    ))}
                  </dl>
                </section>
              ))}
              {(["contacten", "uren"] as const).map((name) => (
                <section key={name} className="rounded-lg border bg-card p-4">
                  <h2 className="mb-2 font-semibold">{childFields[name][0]}</h2>
                  {dossier[name]?.length ? <ul className="space-y-2">{dossier[name].map((row) => <li key={String(row.lijnnr)} className="rounded border p-2 text-sm">
                    {childFields[name][1].filter(([key]) => row[key] != null && row[key] !== "").map(([key, label, type]) => <p key={key}>{label}: {display(row[key], type)}</p>)}
                  </li>)}</ul> : <p className="text-sm text-muted-foreground">Geen regels.</p>}
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
