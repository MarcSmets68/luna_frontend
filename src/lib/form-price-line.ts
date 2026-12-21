import { berekenFormulier, type PrijsContext, type Prijsregel } from "@/lib/api/pricing";

export async function berekenRegel(context: PrijsContext, regel: Prijsregel) {
  const { regels } = await berekenFormulier({ ...context }, [regel]);
  return regels[0];
}
