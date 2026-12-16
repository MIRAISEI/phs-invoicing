import React from "react";
import {
  Document,
  Page,
  Text,
  View,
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
  subject?: string | null;
  notes?: string | null;
  companyName: string;
  companyVatRegNo: string;
  companyAddress: string;
  customerName: string;
  customerVatRegNo?: string | null;
  billingAddress: string;
  deliveryAddress?: string | null;
  vatRatePercent: string;
  subtotal: string;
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

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 42,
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
  title: {
    textAlign: "center",
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    marginBottom: 14,
  },
  columns: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 16,
  },
  colLeft: { width: "48%" },
  colRight: { width: "48%" },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#52525b", fontSize: 8 },
  sectionLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    marginTop: 8,
    marginBottom: 2,
  },
  kvRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  subject: {
    marginBottom: 10,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#18181b",
    color: "#ffffff",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e4e4e7",
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  cNum: { width: "6%" },
  cDesc: { width: "46%" },
  cQty: { width: "16%", textAlign: "right" },
  cRate: { width: "16%", textAlign: "right" },
  cAmt: { width: "16%", textAlign: "right" },
  totalsWrap: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 10,
  },
  totalsBox: { width: "42%" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#f4f4f5",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
  },
  notes: {
    marginTop: 14,
    fontSize: 8,
    color: "#3f3f46",
  },
  closing: {
    marginTop: 10,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    textAlign: "right",
    fontSize: 8,
    color: "#71717a",
  },
});

export function TaxInvoiceDocument({ data }: { data: TaxInvoicePdfData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {data.status !== "ISSUED" && (
          <Text style={styles.watermark}>{data.status}</Text>
        )}

        <Text style={styles.title}>TAX INVOICE</Text>

        <View style={styles.columns}>
          <View style={styles.colLeft}>
            <Text style={styles.muted}>VAT Reg No: {data.companyVatRegNo}</Text>
            <Text style={styles.bold}>{data.companyName}</Text>
            <Text>{data.companyAddress}</Text>

            <Text style={styles.sectionLabel}>Delivery Address:</Text>
            <Text style={styles.bold}>{data.customerName}</Text>
            <Text>{data.deliveryAddress || data.billingAddress}</Text>
            {data.deliveryDate && (
              <Text style={styles.muted}>Delivery Date: {data.deliveryDate}</Text>
            )}
          </View>

          <View style={styles.colRight}>
            <View style={styles.kvRow}>
              <Text style={styles.bold}>Invoice No:</Text>
              <Text style={styles.bold}>{data.invoiceNumber ?? "DRAFT"}</Text>
            </View>
            {data.poNo && (
              <View style={styles.kvRow}>
                <Text>PO No:</Text>
                <Text>{data.poNo}</Text>
              </View>
            )}
            <View style={{ marginTop: 6 }}>
              {data.customerVatRegNo && (
                <Text style={styles.muted}>
                  Customer VAT: {data.customerVatRegNo}
                </Text>
              )}
              <Text style={styles.bold}>{data.customerName}</Text>
              <Text>{data.billingAddress}</Text>
            </View>
            <View style={{ marginTop: 6 }}>
              <View style={styles.kvRow}>
                <Text>Invoice Date:</Text>
                <Text>{data.issueDate}</Text>
              </View>
              <View style={styles.kvRow}>
                <Text>Terms:</Text>
                <Text>{data.termsDays} days</Text>
              </View>
              <View style={styles.kvRow}>
                <Text>Due Date:</Text>
                <Text>{data.dueDate}</Text>
              </View>
            </View>
          </View>
        </View>

        {data.subject && <Text style={styles.subject}>{data.subject}</Text>}

        <View style={styles.tableHeader} fixed>
          <Text style={styles.cNum}>#</Text>
          <Text style={styles.cDesc}>Item &amp; Description</Text>
          <Text style={styles.cQty}>Qty</Text>
          <Text style={styles.cRate}>Rate</Text>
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
            <Text style={styles.cAmt}>{fmtMoney(item.lineTotal)}</Text>
          </View>
        ))}

        <View style={styles.totalsWrap} wrap={false}>
          <View style={styles.totalsBox}>
            <View style={styles.totalRow}>
              <Text>Sub Total</Text>
              <Text>{fmtMoney(data.subtotal)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text>VAT ({data.vatRatePercent}%)</Text>
              <Text>{fmtMoney(data.vatAmount)}</Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.bold}>Total</Text>
              <Text style={styles.bold}>Rs{fmtMoney(data.total)}</Text>
            </View>
            <View style={styles.balanceRow}>
              <Text>Balance Due</Text>
              <Text>Rs{fmtMoney(data.balanceDue)}</Text>
            </View>
          </View>
        </View>

        {data.notes && <Text style={styles.notes}>{data.notes}</Text>}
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
