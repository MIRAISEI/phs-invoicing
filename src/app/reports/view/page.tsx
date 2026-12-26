import {
  getArAgingSummary,
  getCustomerBalanceSummary,
  getPaymentsReceivedReport,
  getSalesByCustomer,
  getSalesByItem,
  getSalesSummary,
} from "@/actions/reports";
import { AppShell } from "@/components/app-nav";
import ReportViewer from "@/components/report-viewer";
import { resolveDatePreset } from "@/lib/report-dates";

export const instant = false;

export default async function ReportViewPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    from?: string;
    to?: string;
    ageBy?: "dueDate" | "issueDate";
  }>;
}) {
  const params = await searchParams;
  const type = params.type ?? "sales-summary";
  const defaultRange = resolveDatePreset("this_month");
  const from = params.from ?? defaultRange.from;
  const to = params.to ?? defaultRange.to;
  const ageBy = params.ageBy ?? "dueDate";

  let title = "Sales Summary";
  let columns: { key: string; label: string; numeric?: boolean }[] = [];
  let rows: Record<string, string | number>[] = [];

  if (type === "sales-summary") {
    title = "Sales Summary";
    columns = [
      { key: "date", label: "Date" },
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "customerName", label: "Customer" },
      { key: "subtotal", label: "Subtotal", numeric: true },
      { key: "discount", label: "Discount", numeric: true },
      { key: "sscl", label: "SSCL", numeric: true },
      { key: "vat", label: "VAT", numeric: true },
      { key: "total", label: "Total", numeric: true },
    ];
    const data = await getSalesSummary(from, to);
    rows = data.rows;
  } else if (type === "sales-by-customer") {
    title = "Sales by Customer";
    columns = [
      { key: "customerName", label: "Customer Name" },
      { key: "invoiceCount", label: "Invoices", numeric: true },
      { key: "sales", label: "Sales", numeric: true },
      { key: "vat", label: "VAT", numeric: true },
      { key: "total", label: "Total", numeric: true },
    ];
    rows = await getSalesByCustomer(from, to);
  } else if (type === "sales-by-item") {
    title = "Sales by Item";
    columns = [
      { key: "code", label: "Item Code" },
      { key: "description", label: "Description" },
      { key: "quantitySold", label: "Qty Sold", numeric: true },
      { key: "amount", label: "Amount", numeric: true },
    ];
    rows = await getSalesByItem(from, to);
  } else if (type === "customer-balance") {
    title = "Customer Balance Summary";
    columns = [
      { key: "customerName", label: "Customer Name" },
      { key: "invoiced", label: "Invoiced", numeric: true },
      { key: "paid", label: "Paid", numeric: true },
      { key: "balanceDue", label: "Balance Due", numeric: true },
    ];
    rows = await getCustomerBalanceSummary();
  } else if (type === "ar-aging") {
    title = "AR Aging Summary";
    columns = [
      { key: "customerName", label: "Customer Name" },
      { key: "current", label: "Current", numeric: true },
      { key: "1-15 Days", label: "1-15 Days", numeric: true },
      { key: "16-30 Days", label: "16-30 Days", numeric: true },
      { key: "31-45 Days", label: "31-45 Days", numeric: true },
      { key: "> 45 Days", label: "> 45 Days", numeric: true },
      { key: "total", label: "Total", numeric: true },
    ];
    rows = await getArAgingSummary(ageBy);
  } else if (type === "payments-received") {
    title = "Payments Received";
    columns = [
      { key: "date", label: "Date" },
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "customerName", label: "Customer" },
      { key: "mode", label: "Mode" },
      { key: "reference", label: "Reference" },
      { key: "amount", label: "Amount", numeric: true },
    ];
    rows = await getPaymentsReceivedReport(from, to);
  }

  return (
    <AppShell>
      <ReportViewer
        title={title}
        type={type}
        from={from}
        to={to}
        ageBy={ageBy}
        columns={columns}
        rows={rows}
      />
    </AppShell>
  );
}
