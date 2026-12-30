import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";

export type TaxInvoicePdfData = {
  invoiceNumber: string | null;
  status: "DRAFT" | "ISSUED" | "CANCELLED";
  issueDate: string;
  dueDate: string;
  deliveryDate?: string | null;
  termsDays: number;
  poNo?: string | null;
  customerId?: string | null;
  customerCode?: string | null;
  customerBrNo?: string | null;
  customerAttention?: string | null;
  customerPhone?: string | null;
  customerPhone2?: string | null;
  subject?: string | null;
  notes?: string | null;
  companyName: string;
  companyVatRegNo: string;
  companyAddress: string;
  companyLogoUrl?: string | null;
  customerName: string;
  customerVatRegNo?: string | null;
  billingAddress: string;
  deliveryAddress?: string | null;
  vatRatePercent: string;
  subtotal: string;
  subtotalBeforeDiscount?: string;
  discountAmount?: string;
  ssclEnabled?: boolean;
  ssclCategoryName?: string | null;
  ssclIsManualAmount?: boolean;
  ssclLiablePct?: string;
  ssclRate?: string;
  ssclAmount?: string;
  vatAmount: string;
  total: string;
  balanceDue: string;
  closingNote: string;
  items: {
    code: string;
    description: string;
    unit: string;
    quantity: string;
    rate: string;
    discount?: string;
    lineTotal: string;
  }[];
};

function fmtMoney(val: string) {
  const num = Number(val);
  if (Number.isNaN(num)) return val;
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtDate(iso: string) {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 40,
    paddingHorizontal: 32,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  watermark: {
    position: "absolute",
    top: "42%",
    left: "20%",
    fontSize: 56,
    fontFamily: "Helvetica-Bold",
    color: "#e4e4e7",
    opacity: 0.45,
    transform: "rotate(-25deg)",
  },
  docTitle: {
    textAlign: "center",
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    marginBottom: 14,
    letterSpacing: 0.5,
  },
  topGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  colLeft: { width: "48%", textAlign: "left" },
  colRight: { width: "48%", textAlign: "right" },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#52525b", fontSize: 8 },
  metaRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 2,
  },
  metaLabel: { width: 110, textAlign: "right", color: "#52525b", paddingRight: 8 },
  metaValue: { width: 110, textAlign: "right", fontFamily: "Helvetica-Bold" },
  subjectLabel: {
    fontSize: 8,
    color: "#71717a",
    marginBottom: 2,
  },
  subjectValue: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    marginBottom: 10,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#333333",
    color: "#ffffff",
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#d4d4d8",
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  cNum: { width: "6%", textAlign: "left" },
  cDesc: { width: "38%", textAlign: "left", paddingRight: 6 },
  cQty: { width: "12%", textAlign: "right" },
  cRate: { width: "14%", textAlign: "right" },
  cDisc: { width: "14%", textAlign: "right" },
  cAmt: { width: "16%", textAlign: "right" },
  totalsWrap: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  totalsBox: {
    width: "52%",
    borderLeftWidth: 0.75,
    borderLeftColor: "#d4d4d8",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  totalLabel: { width: "65%", textAlign: "left" },
  totalVal: { width: "35%", textAlign: "right" },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#f4f4f5",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontFamily: "Helvetica-Bold",
  },
  notesHeading: {
    marginTop: 18,
    fontSize: 9,
    color: "#52525b",
    marginBottom: 4,
  },
  notesText: {
    fontSize: 8,
    color: "#3f3f46",
    lineHeight: 1.4,
  },
  closing: {
    marginTop: 6,
    fontSize: 8,
    color: "#3f3f46",
  },
  footer: {
    position: "absolute",
    bottom: 18,
    left: 32,
    right: 32,
    borderTopWidth: 0.5,
    borderTopColor: "#d4d4d8",
    paddingTop: 4,
    textAlign: "right",
    fontSize: 8,
    color: "#71717a",
  },
});

export function TaxInvoiceDocument({ data }: { data: TaxInvoicePdfData }) {
  const hasDiscount = Number(data.discountAmount ?? 0) > 0;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {data.status !== "ISSUED" && (
          <Text style={styles.watermark}>{data.status}</Text>
        )}

        <Text style={styles.docTitle}>TAX INVOICE</Text>

        <View style={styles.topGrid}>
          <View style={styles.colLeft}>
            {data.companyLogoUrl && (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image
                src={data.companyLogoUrl}
                style={{ width: 90, height: 40, objectFit: "contain", marginBottom: 6 }}
              />
            )}
            <Text style={styles.bold}>{data.companyName}</Text>
            <Text style={styles.muted}>VAT Reg No: {data.companyVatRegNo}</Text>
            <Text>{data.companyAddress}</Text>

            <Text style={{ marginTop: 10, fontFamily: "Helvetica-Bold" }}>
              Bill To:
            </Text>
            <Text style={styles.bold}>{data.customerName}</Text>
            {data.customerBrNo && (
              <Text style={styles.muted}>BR No: {data.customerBrNo}</Text>
            )}
            {data.customerAttention && (
              <Text>Attn: {data.customerAttention}</Text>
            )}
            {data.customerPhone && (
              <Text>Tel: {data.customerPhone}</Text>
            )}
            {data.customerPhone2 && (
              <Text>Tel: {data.customerPhone2}</Text>
            )}
            {data.customerVatRegNo && (
              <Text style={styles.muted}>
                VAT Reg No: {data.customerVatRegNo}
              </Text>
            )}
            <Text>{data.billingAddress}</Text>
            {data.deliveryAddress && (
              <Text style={{ marginTop: 4 }}>
                Delivery: {data.deliveryAddress}
              </Text>
            )}
          </View>

          <View style={styles.colRight}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invoice #:</Text>
              <Text style={styles.metaValue}>
                {data.invoiceNumber ?? "DRAFT"}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Invoice Date:</Text>
              <Text style={styles.metaValue}>{fmtDate(data.issueDate)}</Text>
            </View>
            {(data.customerCode || data.customerId) && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Customer ID:</Text>
                <Text style={styles.metaValue}>
                  {data.customerCode ?? data.customerId}
                </Text>
              </View>
            )}
            {data.poNo && (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Customer PO No.:</Text>
                <Text style={styles.metaValue}>{data.poNo}</Text>
              </View>
            )}
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Due Date:</Text>
              <Text style={styles.metaValue}>{fmtDate(data.dueDate)}</Text>
            </View>
          </View>
        </View>

        {data.subject && (
          <View>
            <Text style={styles.subjectLabel}>Subject:</Text>
            <Text style={styles.subjectValue}>{data.subject}</Text>
          </View>
        )}

        <View style={styles.tableHeader} fixed>
          <Text style={styles.cNum}>#</Text>
          <Text style={styles.cDesc}>Item &amp; Description</Text>
          <Text style={styles.cQty}>Qty</Text>
          <Text style={styles.cRate}>Unit Price</Text>
          <Text style={styles.cDisc}>Discount</Text>
          <Text style={styles.cAmt}>Amount</Text>
        </View>

        {data.items.map((item, idx) => (
          <View key={idx} style={styles.tableRow} wrap={false}>
            <Text style={styles.cNum}>{idx + 1}</Text>
            <View style={styles.cDesc}>
              <Text style={styles.bold}>{item.code}</Text>
              <Text>{item.description}</Text>
            </View>
            <View style={styles.cQty}>
              <Text>{fmtMoney(item.quantity)}</Text>
              <Text style={styles.muted}>{item.unit}</Text>
            </View>
            <Text style={styles.cRate}>{fmtMoney(item.rate)}</Text>
            <Text style={styles.cDisc}>
              {fmtMoney(item.discount ?? "0.00")}
            </Text>
            <Text style={styles.cAmt}>{fmtMoney(item.lineTotal)}</Text>
          </View>
        ))}

        <View style={styles.totalsWrap} wrap={false}>
          <View style={styles.totalsBox}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalVal}>
                {fmtMoney(data.subtotalBeforeDiscount ?? data.subtotal)}
              </Text>
            </View>
            {hasDiscount && (
              <>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Discount</Text>
                  <Text style={styles.totalVal}>
                    -{fmtMoney(data.discountAmount ?? "0.00")}
                  </Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Subtotal after discount</Text>
                  <Text style={styles.totalVal}>{fmtMoney(data.subtotal)}</Text>
                </View>
              </>
            )}
            {data.ssclEnabled && (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>
                  {data.ssclIsManualAmount
                    ? `SSCL (${data.ssclCategoryName ?? "Category"}, manual amount)`
                    : `SSCL (${data.ssclCategoryName ?? "Category"}, ${data.ssclLiablePct ?? "0"}% × ${data.ssclRate ?? "2.5"}%)`}
                </Text>
                <Text style={styles.totalVal}>
                  {fmtMoney(data.ssclAmount ?? "0.00")}
                </Text>
              </View>
            )}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>
                VAT {data.vatRatePercent}% (on subtotal + SSCL)
              </Text>
              <Text style={styles.totalVal}>{fmtMoney(data.vatAmount)}</Text>
            </View>
            <View style={styles.balanceRow}>
              <Text style={styles.totalLabel}>Grand Total</Text>
              <Text style={styles.totalVal}>Rs{fmtMoney(data.total)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.notesHeading}>Notes</Text>
        {data.notes && <Text style={styles.notesText}>{data.notes}</Text>}
        <Text style={styles.closing}>{data.closingNote}</Text>

        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Page ${pageNumber} of ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

export async function renderTaxInvoicePdfBuffer(data: TaxInvoicePdfData) {
  return renderToBuffer(<TaxInvoiceDocument data={data} />);
}
