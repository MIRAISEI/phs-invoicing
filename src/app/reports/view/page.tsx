import {
  getArAgingSummary,
  getArAgingDetails,
  getCustomerBalanceSummary,
  getInvoiceDetailsReport,
  getPaymentsReceivedReport,
  getSalesByCustomer,
  getSalesByItem,
  getSalesSummary,
  getTimeToGetPaidReport,
} from "@/actions/reports";
import { listCustomers } from "@/actions/customers";
import { listItems } from "@/actions/items";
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
    groupBy?: "invoice" | "day" | "week" | "month";
    customerId?: string;
    itemId?: string;
  }>;
}) {
  const params = await searchParams;
  const type = params.type ?? "sales-summary";
  const defaultRange = resolveDatePreset("this_month");
  const from = params.from ?? defaultRange.from;
  const to = params.to ?? defaultRange.to;
  const ageBy = params.ageBy ?? "dueDate";
  const groupBy = params.groupBy ?? "invoice";
  const customerId = params.customerId ?? "";
  const itemId = params.itemId ?? "";
  const customerFilterTypes = new Set([
    "sales-summary",
    "sales-by-customer",
    "sales-by-item",
    "invoice-details",
    "payments-received",
  ]);
  const [customerRows, itemRows] = await Promise.all([
    customerFilterTypes.has(type) ? listCustomers() : Promise.resolve([]),
    type === "sales-by-item" ? listItems() : Promise.resolve([]),
  ]);
  const customers = customerRows.map((customer) => ({
    id: customer.id,
    name: customer.name,
    code: customer.customerCode,
  }));
  const items = itemRows.map((item) => ({
    id: item.id,
    name: item.description,
    code: item.code,
  }));

  let title = "Sales Summary";
  let summary: string | undefined;
  let columns: {
    key: string;
    label: string;
    numeric?: boolean;
    summarize?: boolean;
  }[] = [];
  let rows: Record<string, string | number>[] = [];

  if (type === "sales-summary") {
    title = "Sales Summary";
    columns = [
      { key: "date", label: groupBy === "invoice" ? "Date" : "Period" },
      ...(groupBy === "invoice"
        ? [
            { key: "invoiceNumber", label: "Invoice #" },
            { key: "customerName", label: "Customer" },
          ]
        : [{ key: "invoiceCount", label: "Invoices", numeric: true }]),
      { key: "subtotal", label: "Subtotal", numeric: true },
      { key: "discount", label: "Discount", numeric: true },
      { key: "sscl", label: "SSCL", numeric: true },
      { key: "vat", label: "VAT", numeric: true },
      {
        key: groupBy === "invoice" ? "salesWithTax" : "salesWithTax",
        label: "Sales with Tax",
        numeric: true,
      },
    ];
    const data = await getSalesSummary(from, to, groupBy, customerId || undefined);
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
    rows = await getSalesByCustomer(from, to, customerId || undefined);
  } else if (type === "sales-by-item") {
    title = "Sales by Item";
    columns = [
      { key: "code", label: "Item Code" },
      { key: "description", label: "Description" },
      { key: "quantitySold", label: "Qty Sold", numeric: true },
      { key: "amount", label: "Amount", numeric: true },
      {
        key: "averagePrice",
        label: "Average Price",
        numeric: true,
        summarize: false,
      },
    ];
    rows = await getSalesByItem(
      from,
      to,
      itemId || undefined,
      customerId || undefined
    );
  } else if (type === "customer-balance") {
    title = "Customer Balance Summary";
    columns = [
      { key: "customerName", label: "Customer Name" },
      { key: "invoiced", label: "Invoiced", numeric: true },
      { key: "paid", label: "Paid", numeric: true },
      { key: "balanceDue", label: "Balance Due", numeric: true },
    ];
    rows = await getCustomerBalanceSummary();
  } else if (type === "invoice-details") {
    title = "Invoice Details";
    columns = [
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "issueDate", label: "Issue Date" },
      { key: "dueDate", label: "Due Date" },
      { key: "customerName", label: "Customer" },
      { key: "status", label: "Status" },
      { key: "subtotal", label: "Subtotal", numeric: true },
      { key: "discount", label: "Discount", numeric: true },
      { key: "sscl", label: "SSCL", numeric: true },
      { key: "vat", label: "VAT", numeric: true },
      { key: "total", label: "Total", numeric: true },
      { key: "paid", label: "Paid", numeric: true },
      { key: "balanceDue", label: "Balance Due", numeric: true },
    ];
    rows = await getInvoiceDetailsReport(from, to, customerId || undefined);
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
  } else if (type === "ar-aging-details") {
    title = "AR Aging Details";
    columns = [
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "customerName", label: "Customer" },
      { key: "issueDate", label: "Issue Date" },
      { key: "dueDate", label: "Due Date" },
      {
        key: "daysPastDue",
        label: "Days Past Due",
        numeric: true,
        summarize: false,
      },
      { key: "agingBucket", label: "Aging Bucket" },
      { key: "balanceDue", label: "Balance Due", numeric: true },
    ];
    rows = await getArAgingDetails();
  } else if (type === "payments-received") {
    title = "Payments Received";
    columns = [
      { key: "date", label: "Date" },
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "customerName", label: "Customer" },
      { key: "mode", label: "Mode" },
      { key: "reference", label: "Reference" },
      { key: "note", label: "Note" },
      { key: "amount", label: "Amount", numeric: true },
    ];
    rows = await getPaymentsReceivedReport(from, to, customerId || undefined);
  } else if (type === "time-to-get-paid") {
    title = "Time to Get Paid";
    columns = [
      { key: "invoiceNumber", label: "Invoice #" },
      { key: "customerName", label: "Customer" },
      { key: "issueDate", label: "Issue Date" },
      { key: "paidDate", label: "Paid Date" },
      {
        key: "daysToGetPaid",
        label: "Days to Get Paid",
        numeric: true,
        summarize: false,
      },
      { key: "total", label: "Total", numeric: true },
    ];
    const data = await getTimeToGetPaidReport(from, to);
    rows = data.rows;
    summary = `Average time to get paid: ${data.averageDaysToGetPaid} days`;
  }

  return (
    <AppShell>
      <ReportViewer
        title={title}
        type={type}
        from={from}
        to={to}
        ageBy={ageBy}
        groupBy={groupBy}
        customerId={customerId}
        itemId={itemId}
        customers={customers}
        items={items}
        summary={summary}
        columns={columns}
        rows={rows}
      />
    </AppShell>
  );
}
