import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL must be set");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin@123456", 12);
  const staffPasswordHash = await bcrypt.hash("Staff@123456", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@phs.lk" },
    update: {
      name: "PHS Admin",
      role: Role.ADMIN,
      isActive: true,
    },
    create: {
      email: "admin@phs.lk",
      name: "PHS Admin",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: "staff@phs.lk" },
    update: {
      name: "PHS Staff",
      role: Role.STAFF,
      isActive: true,
    },
    create: {
      email: "staff@phs.lk",
      name: "PHS Staff",
      passwordHash: staffPasswordHash,
      role: Role.STAFF,
      isActive: true,
    },
  });

  await prisma.companyProfile.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "Prestige Hospitality Supplies PVT LTD",
      vatRegNo: "228897043",
      address: "Colombo, Sri Lanka",
      defaultTerms: "Pay within 30 days",
      closingNote: "Thanks for your business.",
    },
  });

  const existingVat = await prisma.vatRate.findFirst();
  if (!existingVat) {
    await prisma.vatRate.create({
      data: {
        rate: 18.0,
        effectiveFrom: new Date("2024-01-01T00:00:00Z"),
      },
    });
  }

  const ssclCategories = [
    { name: "Importer", liablePct: 100, isManualAmount: false },
    { name: "Manufacturer", liablePct: 85, isManualAmount: false },
    { name: "Wholesale / Retail", liablePct: 50, isManualAmount: false },
    { name: "Services", liablePct: 100, isManualAmount: false },
    { name: "Distributor (Wholesale)", liablePct: 50, isManualAmount: false },
    { name: "Import & Sale (Lubricants/Fuel)", liablePct: 100, isManualAmount: false },
    { name: "Real Estate & Construction", liablePct: 100, isManualAmount: false },
    { name: "Financial services (manual amount)", liablePct: 0, isManualAmount: true },
  ];

  for (const cat of ssclCategories) {
    await prisma.ssclCategory.upsert({
      where: {
        companyId_name: { companyId: "default", name: cat.name },
      },
      update: {
        liablePct: cat.liablePct,
        isManualAmount: cat.isManualAmount,
      },
      create: {
        companyId: "default",
        name: cat.name,
        liablePct: cat.liablePct,
        isManualAmount: cat.isManualAmount,
      },
    });
  }

  console.log("Seeded users:", {
    admin: { email: admin.email, role: admin.role },
    staff: { email: staff.email, role: staff.role },
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
