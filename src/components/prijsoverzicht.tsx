"use client";

import type { Prijsresultaat } from "@/lib/api/pricing";

const amount = new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Prijsoverzicht({ resultaat }: { resultaat: Prijsresultaat }) {
  const { netto, kortingBedrag, recupel, btw, inclBtw, kvk, aankoop, marge, margeKleur } = resultaat;
  return (
    <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:max-w-lg" aria-label="Prijsberekening">
      <dt>Netto excl. btw</dt><dd>{amount.format(netto)}</dd>
      <dt>Algemene korting</dt><dd>{amount.format(kortingBedrag)}</dd>
      <dt>Recupel</dt><dd>{amount.format(recupel)}</dd>
      {resultaat.btwGroepen.map((groep) => (
        <div key={groep.btwKode} className="contents">
          <dt>Btw {groep.btwKode} ({groep.percentage}%) over {amount.format(groep.basis)}</dt>
          <dd>{amount.format(groep.btwBedrag)}</dd>
        </div>
      ))}
      <dt>Totaal btw</dt><dd>{amount.format(btw)}</dd>
      <dt className="font-semibold">Totaal incl. btw</dt><dd className="font-semibold">{amount.format(inclBtw)}</dd>
      <dt>Korting voor contant</dt><dd>{amount.format(kvk)}</dd>
      <dt>Aankoop</dt><dd>{amount.format(aankoop)}</dd>
      <dt>Marge</dt>
      <dd className={margeKleur === 12 ? "text-red-600" : margeKleur === 9 ? "text-blue-600" : undefined}>
        {marge === null ? "—" : `${amount.format(marge)}%`}
      </dd>
    </dl>
  );
}
