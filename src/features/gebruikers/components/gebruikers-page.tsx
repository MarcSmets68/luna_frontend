"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { GebruikerItem } from "@/lib/api-client";

export function GebruikersPage({ items }: { items: GebruikerItem[] }) {
  const [zoekterm, setZoekterm] = useState("");
  const [status, setStatus] = useState("alle");
  const zoekwaarde = zoekterm.trim().toLowerCase();
  const gebruikers = items.filter((item) =>
    (status === "alle" || item.passief === (status === "passief")) &&
    (item.kode.toLowerCase().includes(zoekwaarde) || item.naam.toLowerCase().includes(zoekwaarde))
  );

  return (
    <>
      <PageHeader section="Systeem" title="Gebruikers">Alleen-lezen overzicht</PageHeader>
      <Card>
        <CardContent>
          <div className="mb-5 flex flex-wrap items-end gap-4">
            <label className="grid w-full gap-1.5 font-medium sm:w-72">
              Zoek op kode of naam
              <Input
                type="search"
                value={zoekterm}
                onChange={(event) => setZoekterm(event.target.value)}
                placeholder="Bijv. JP of Janssens"
              />
            </label>
            <label className="grid gap-1.5 font-medium">
              Status
              <select
                className="h-9 min-w-28 rounded-lg border border-input bg-card px-3 shadow-xs"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="alle">Alle</option>
                <option value="actief">Actief</option>
                <option value="passief">Passief</option>
              </select>
            </label>
            <p className="py-2 text-sm text-muted-foreground sm:ml-auto" role="status">
              {gebruikers.length} van {items.length} gebruikers
            </p>
          </div>
          {gebruikers.length === 0 ? (
            <p className="border-t border-border pt-4 text-sm text-muted-foreground">
              {items.length === 0 ? "Er zijn geen gebruikers." : "Geen gebruikers gevonden met deze filters."}
            </p>
          ) : (
            <Table aria-label="Gebruikers">
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Naam</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Controle</TableHead>
                  <TableHead>Productie</TableHead>
                  <TableHead>Planning</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gebruikers.map((item) => (
                  <TableRow key={item.kode}>
                    <TableCell className="font-semibold">{item.kode || "—"}</TableCell>
                    <TableCell>{item.naam || "—"}</TableCell>
                    <TableCell>{item.niveau}</TableCell>
                    <TableCell>{item.swControle ? "Ja" : "Nee"}</TableCell>
                    <TableCell>{item.swProductie ? "Ja" : "Nee"}</TableCell>
                    <TableCell>{item.swPlanning ? "Ja" : "Nee"}</TableCell>
                    <TableCell>
                      <Badge variant={item.passief ? "secondary" : "default"}>
                        {item.passief ? "Passief" : "Actief"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
