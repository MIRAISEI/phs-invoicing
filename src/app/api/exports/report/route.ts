import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { AuthError } from "@/lib/rbac";
import { resolveReportCompanyId } from "@/lib/report-scope";
import {
  getArAgingDetails,
  getArAgingSummary,
  getCustomerBalanceSummary,
  getInvoiceDetailsReport,
  getPaymentsReceivedReport,
  getSalesByCustomer,
  getSalesByItem,
  getSalesSummary,
  getTimeToGetPaidReport,
} from "@/actions/reports";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") ?? "sales-summary";
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const groupBy = searchParams.get("groupBy") ?? "invoice";
  const ageBy = searchParams.get("ageBy") === "issueDate" ? "issueDate" : "dueDate";
  const customerId = searchParams.get("customerId") ?? undefined;
  const itemId = searchParams.get("itemId") ?? undefined;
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

  let title: string;
  let rows: Record<string, string | number>[];
  switch (type) {
    case "sales-summary":
      title = "Sales Summary";
      rows = (
        await getSalesSummary(
        from,
        to,
        groupBy === "day" || groupBy === "week" || groupBy === "month"
          ? groupBy
          : "invoice",
          customerId,
          companyId
        )
      ).rows;
      break;
    case "sales-by-customer":
      title = "Sales by Customer";
      rows = await getSalesByCustomer(from, to, customerId, companyId);
      break;
    case "sales-by-item":
      title = "Sales by Item";
      rows = await getSalesByItem(from, to, itemId, customerId, companyId);
      break;
    case "customer-balance":
      title = "Customer Balance Summary";
      rows = await getCustomerBalanceSummary(companyId);
      break;
    case "ar-aging":
      title = "AR Aging Summary";
      rows = await getArAgingSummary(ageBy, companyId);
      break;
    case "ar-aging-details":
      title = "AR Aging Details";
      rows = await getArAgingDetails(companyId);
      break;
    case "invoice-details":
      title = "Invoice Details";
      rows = await getInvoiceDetailsReport(from, to, customerId, companyId);
      break;
    case "payments-received":
      title = "Payments Received";
      rows = await getPaymentsReceivedReport(from, to, customerId, companyId);
      break;
    case "time-to-get-paid":
      title = "Time to Get Paid";
      rows = (await getTimeToGetPaidReport(from, to, companyId)).rows;
      break;
    default:
      return NextResponse.json({ error: "Unknown report type." }, { status: 400 });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(title.slice(0, 31));
  const keys = rows[0] ? Object.keys(rows[0]) : [];
  sheet.columns = keys.map((key) => ({
    header: key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
    key,
    width: Math.min(36, Math.max(14, key.length + 4)),
  }));
  for (const row of rows) sheet.addRow(row);
  sheet.getRow(1).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `${type}-${companyId}-${from ?? "all"}-to-${to ?? "all"}.xlsx`;
  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
