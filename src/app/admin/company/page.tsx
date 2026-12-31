import { getCompanyProfile } from "@/actions/admin/company";
import CompanyClient from "./company-client";

export const instant = false;

export default async function AdminCompanyPage() {
  const { profile, vatRates, ssclCategories } = await getCompanyProfile();
  return (
    <CompanyClient
      profile={profile}
      vatRates={vatRates}
      ssclCategories={ssclCategories}
    />
  );
}
