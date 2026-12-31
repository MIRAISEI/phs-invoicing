import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getVatReport } from "@/actions/reports";
import { AuthError } from "@/lib/rbac";
import { resolveReportCompanyId } from "@/lib/report-scope";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  let companyId: string;
  try {
    companyId = await resolveReportCompanyId(
      searchParams.get("companyId") ?? undefined
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }

  const report = await getVatReport(from, to, companyId);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("VAT Report");

  sheet.columns = [
    { header: "Date", key: "issueDate", width: 14 },
    { header: "Invoice #", key: "invoiceNumber", width: 22 },
    { header: "Customer", key: "customerName", width: 32 },
    { header: "Customer VAT No", key: "customerVat", width: 18 },
    { header: "Status", key: "status", width: 12 },
    { header: "Taxable Value", key: "taxableValue", width: 16 },
    { header: "VAT", key: "vatAmount", width: 14 },
    { header: "Total", key: "total", width: 16 },
  ];

  for (const row of report.rows) {
    sheet.addRow(row);
  }

  sheet.addRow({});
  sheet.addRow({
    status: "ISSUED TOTALS",
    taxableValue: report.totals.taxableValue,
    vatAmount: report.totals.vatAmount,
    total: report.totals.total,
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const fileName = `vat-report-${companyId}-${report.from}-to-${report.to}.xlsx`;

  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
