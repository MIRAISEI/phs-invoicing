import { listCustomers } from "@/actions/customers";
import { listItems } from "@/actions/items";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-nav";
import NewInvoiceClient from "./new-invoice-client";

export const instant = false;

export default async function NewInvoicePage() {
  let ssclCategories = await prisma.ssclCategory.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  if (ssclCategories.length === 0) {
    await prisma.ssclCategory.createMany({
      data: [
        { name: "Wholesale / Retail", liablePct: 50 },
        { name: "Manufacturing", liablePct: 85 },
        { name: "Services / Other", liablePct: 100 },
      ],
      skipDuplicates: true,
    });
    ssclCategories = await prisma.ssclCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
  }

  const [customers, items, company] = await Promise.all([
    listCustomers(),
    listItems(),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
  ]);

  const activeCustomers = customers.filter((c) => c.isActive);
  const activeItems = items.filter((i) => i.isActive);

  return (
    <AppShell>
      <NewInvoiceClient
        customers={activeCustomers}
        items={activeItems}
        ssclEnabledDefault={company?.ssclEnabledDefault ?? false}
        ssclRate={company ? Number(company.ssclRate) : 2.5}
        ssclCategories={ssclCategories.map((c) => ({
          id: c.id,
          name: c.name,
          liablePct: Number(c.liablePct),
        }))}
      />
    </AppShell>
  );
}
