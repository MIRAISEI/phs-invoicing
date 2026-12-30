import { listCustomers } from "@/actions/customers";
import { listItems } from "@/actions/items";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-nav";
import { requireAuth } from "@/lib/rbac";
import NewInvoiceClient from "./new-invoice-client";

export const instant = false;

export default async function NewInvoicePage() {
  const user = await requireAuth();
  let ssclCategories = await prisma.ssclCategory.findMany({
    where: { companyId: user.companyId, isActive: true },
    orderBy: { name: "asc" },
  });

  if (ssclCategories.length === 0) {
    await prisma.ssclCategory.createMany({
      data: [
        { companyId: user.companyId, name: "Importer", liablePct: 100 },
        { companyId: user.companyId, name: "Manufacturer", liablePct: 85 },
        { companyId: user.companyId, name: "Wholesale / Retail", liablePct: 50 },
        { companyId: user.companyId, name: "Services", liablePct: 100 },
        { companyId: user.companyId, name: "Distributor (Wholesale)", liablePct: 50 },
        { companyId: user.companyId, name: "Import & Sale (Lubricants/Fuel)", liablePct: 100 },
        { companyId: user.companyId, name: "Real Estate & Construction", liablePct: 100 },
        {
          companyId: user.companyId,
          name: "Financial services (manual amount)",
          liablePct: 0,
          isManualAmount: true,
        },
      ],
      skipDuplicates: true,
    });
    ssclCategories = await prisma.ssclCategory.findMany({
      where: { companyId: user.companyId, isActive: true },
      orderBy: { name: "asc" },
    });
  }

  const today = new Date();
  const [customers, items, company, vatRates] = await Promise.all([
    listCustomers(),
    listItems(),
    prisma.companyProfile.findUnique({ where: { id: user.companyId } }),
    prisma.vatRate.findMany({
      where: { companyId: user.companyId },
      orderBy: { effectiveFrom: "asc" },
    }),
  ]);

  const activeCustomers = customers.filter((c) => c.isActive);
  const activeItems = items
    .filter((i) => i.isActive)
    .map((item) => ({
      ...item,
      imageUrl:
        item.images.find((image) => image.isMain)?.thumbUrl ??
        item.images[0]?.thumbUrl ??
        null,
    }));
  const effectiveVatRate =
    [...vatRates].reverse().find((record) => record.effectiveFrom <= today);

  return (
    <AppShell>
      <NewInvoiceClient
        customers={activeCustomers}
        items={activeItems}
        ssclEnabledDefault={company?.ssclEnabledDefault ?? false}
        ssclRate={company ? Number(company.ssclRate) : 2.5}
        vatRate={effectiveVatRate ? Number(effectiveVatRate.rate) : 18}
        vatRates={vatRates.map((record) => ({
          rate: Number(record.rate),
          effectiveFrom: record.effectiveFrom.toISOString().slice(0, 10),
        }))}
        defaultSsclCategoryId={company?.defaultSsclCategoryId ?? ""}
        ssclCategories={ssclCategories.map((c) => ({
          id: c.id,
          name: c.name,
          liablePct: Number(c.liablePct),
          isManualAmount: c.isManualAmount,
        }))}
      />
    </AppShell>
  );
}
