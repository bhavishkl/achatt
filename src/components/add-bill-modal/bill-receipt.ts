import type { Company } from "@/lib/types";
import type { Bill, Patient } from "@/types/patient";
import { amountToWords, formatDisplayDate } from "@/components/add-bill-modal/utils";

const formatAmount = (value: number) =>
  value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function buildBillReceiptHtml({
  patient, bill, paidCash, paidOnline, receiptNo, companyProfile,
}: {
  patient: Patient; bill: Bill; paidCash: number; paidOnline: number;
  receiptNo: string; companyProfile: Company | null;
}) {
  const companyName = companyProfile?.name || patient.hospitalName || "Hospital";
  const companyAddress = companyProfile?.address || "";
  const companyEmail = companyProfile?.emailId || "";
  const companyPhone = [companyProfile?.mobileNumber1, companyProfile?.mobileNumber2].filter(Boolean).join(", ");
  const amountReceived = paidCash + paidOnline;
  const paymentDate = formatDisplayDate(bill.date);
  const printDateTime = new Date().toLocaleString("en-IN", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return `
    <!DOCTYPE html><html><head><meta charset="utf-8" />
    <title>Payment Receipt ${receiptNo} - ${patient.name}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: Arial, sans-serif; color: #111; max-width: 132mm; min-height: 150mm; margin: 0 auto; padding: 8mm; }
      .header { text-align: center; margin-bottom: 18px; }
      .header h1 { font-size: 21px; margin: 0 0 5px; }
      .header p { font-size: 11px; margin: 3px 0; }
      .banner { border: 1px solid #111; background: #f3f4f6; padding: 8px; text-align: center; font-size: 13px; font-weight: 700; letter-spacing: .6px; margin-bottom: 18px; }
      .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; font-size: 12px; margin-bottom: 18px; }
      .meta div { line-height: 1.5; }
      .label { color: #444; font-size: 10px; text-transform: uppercase; }
      .value { font-weight: 700; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #222; padding: 8px; }
      th { background: #f3f4f6; text-align: left; }
      td.amount, th.amount { text-align: right; }
      .total td { font-size: 14px; font-weight: 700; }
      .words { margin-top: 12px; border: 1px solid #222; padding: 9px; font-size: 11px; }
      .footer { border-top: 1px solid #222; margin-top: 42px; padding-top: 12px; text-align: center; font-size: 10px; }
      @media print { @page { size: A5 portrait; margin: 8mm; } body { padding: 0; } }
    </style></head><body>
      <header class="header"><h1>${companyName}</h1>
        ${companyAddress ? `<p>${companyAddress}</p>` : ""}
        ${companyEmail ? `<p>Email: ${companyEmail}</p>` : ""}
        ${companyPhone ? `<p>Phone: ${companyPhone}</p>` : ""}
      </header>
      <div class="banner">BILL PAYMENT RECEIPT</div>
      <section class="meta">
        <div><span class="label">Patient</span><br /><span class="value">${patient.prefix} ${patient.name}</span></div>
        <div><span class="label">Receipt No.</span><br /><span class="value">${receiptNo}</span></div>
        <div><span class="label">Registration No.</span><br /><span class="value">${patient.regNo}</span></div>
        <div><span class="label">Receipt Date</span><br /><span class="value">${paymentDate}</span></div>
        <div><span class="label">IP No.</span><br /><span class="value">${patient.ipNumber || "-"}</span></div>
        <div><span class="label">Bill No.</span><br /><span class="value">${bill.billNo || "-"}</span></div>
        <div><span class="label">Ward / Bed</span><br /><span class="value">${patient.wardName} / ${patient.bedNo}</span></div>
        <div><span class="label">Attender Mobile</span><br /><span class="value">${patient.attenderMobile || "-"}</span></div>
      </section>
      <table><thead><tr><th>Payment Details</th><th class="amount">Amount (Rs)</th></tr></thead><tbody>
        ${paidCash > 0 ? `<tr><td>Cash received</td><td class="amount">${formatAmount(paidCash)}</td></tr>` : ""}
        ${paidOnline > 0 ? `<tr><td>Online payment received (UPI / Card / Bank)</td><td class="amount">${formatAmount(paidOnline)}</td></tr>` : ""}
        <tr class="total"><td>Total Amount Received</td><td class="amount">${formatAmount(amountReceived)}</td></tr>
      </tbody></table>
      <div class="words"><strong>Amount in Words:</strong> ${amountToWords(amountReceived)}</div>
      <div class="footer"><p>Bill reference: ${bill.billNo || bill.id}</p><p>Printed: ${printDateTime}</p><p>This is a computer-generated payment receipt.</p></div>
    </body></html>`;
}