import { unstable_rethrow } from "next/navigation";
import { ApiErrorMessage } from "@/components/error/api-error-message";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/ui/page-header";
import { SysteemParametersPage } from "@/features/systeem-parameters/components/systeem-parameters-page";
import { ApiError, getSysteemParameters } from "@/lib/api-client";

export default async function SysteemParametersRoute() {
  let parameters;
  try {
    parameters = await getSysteemParameters();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError && error.status === 403) {
      return (
        <AppShell>
          <PageHeader section="Systeem" title="Systeemparameters" />
          <p role="alert" className="text-sm text-destructive">
            Alleen Directie/Beheer mag systeemparameters raadplegen.
          </p>
        </AppShell>
      );
    }
    return <ApiErrorMessage error={error} pageName="de systeemparameters" />;
  }

  return (
    <AppShell>
      <SysteemParametersPage initialParameters={parameters} />
    </AppShell>
  );
}
