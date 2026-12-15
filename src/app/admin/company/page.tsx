import { getCompanyProfile } from "@/actions/admin/company";
import CompanyClient from "./company-client";

export const instant = false;

export default async function AdminCompanyPage() {
  const { profile, vatRates } = await getCompanyProfile();
  return <CompanyClient profile={profile} vatRates={vatRates} />;
}
