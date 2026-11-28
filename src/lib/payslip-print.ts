export interface PrintablePayslip {
  month: number;
  year: number;
  basicSalary: number;
  hra: number;
  conveyanceAllowance: number;
  medicalAllowance: number;
  specialAllowance: number;
  overtimePay: number;
  incentives: number;
  bonus: number;
  grossEarnings: number;
  pfDeduction: number;
  esiDeduction: number;
  professionalTax: number;
  tdsDeduction: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  paymentStatus: string;
  paymentDate?: string | Date | null;
  paymentReference?: string | null;
  employee?: {
    fullName?: string;
    employeeCode?: string;
    dept?: { name?: string } | null;
    designation?: { title?: string } | null;
  } | null;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

function formatCurrency(value: number) {
  return `Rs. ${Number(value || 0).toLocaleString('en-IN')}`;
}

export function printPayslip(payslip: PrintablePayslip) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Allow popups to print or save this payslip as a PDF.');
  printWindow.opener = null;

  const period = new Date(payslip.year, payslip.month - 1, 1).toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const employeeName = escapeHtml(payslip.employee?.fullName || 'Employee');
  const employeeCode = escapeHtml(payslip.employee?.employeeCode || '—');
  const department = escapeHtml(payslip.employee?.dept?.name || '—');
  const designation = escapeHtml(payslip.employee?.designation?.title || '—');
  const status = escapeHtml(payslip.paymentStatus || 'Pending');
  const paymentReference = escapeHtml(payslip.paymentReference || '—');
  const paymentDate = payslip.paymentDate
    ? new Date(payslip.paymentDate).toLocaleDateString('en-IN')
    : '—';

  const rows = [
    ['Basic salary', payslip.basicSalary],
    ['House rent allowance', payslip.hra],
    ['Conveyance allowance', payslip.conveyanceAllowance],
    ['Medical allowance', payslip.medicalAllowance],
    ['Special allowance', payslip.specialAllowance],
    ['Overtime pay', payslip.overtimePay],
    ['Incentives', payslip.incentives],
    ['Bonus', payslip.bonus],
    ['Provident fund', -payslip.pfDeduction],
    ['Employee state insurance', -payslip.esiDeduction],
    ['Professional tax', -payslip.professionalTax],
    ['Tax deduction', -payslip.tdsDeduction],
    ['Other deductions', -payslip.otherDeductions],
  ];

  printWindow.document.write(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <title>Salary statement - ${employeeCode} - ${escapeHtml(period)}</title>
        <style>
          body{font:14px Arial,sans-serif;color:#172033;max-width:760px;margin:40px auto;padding:0 24px}
          h1{font-size:22px;margin-bottom:4px}p{color:#475569;margin:5px 0}
          .notice{font-size:12px;color:#64748b;border:1px solid #cbd5e1;padding:10px;margin:20px 0}
          .identity{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#f1f5f9;padding:16px;margin:18px 0}
          table{width:100%;border-collapse:collapse;margin:16px 0}
          th,td{padding:9px;border-bottom:1px solid #e2e8f0;text-align:left}
          th:last-child,td:last-child{text-align:right}
          .total{font-weight:bold}.net{font-size:18px;font-weight:bold;text-align:right;margin-top:18px}
          @media print{body{margin:0 auto;padding:0 12px}}
        </style>
      </head>
      <body>
        <h1>FactoryOS Salary Statement</h1>
        <p>${escapeHtml(period)}</p>
        <div class="notice">Demonstration system statement. Verify company and payroll details with HR before official use.</div>
        <div class="identity">
          <div><strong>Employee</strong><br>${employeeName}</div>
          <div><strong>Employee ID</strong><br>${employeeCode}</div>
          <div><strong>Department</strong><br>${department}</div>
          <div><strong>Designation</strong><br>${designation}</div>
          <div><strong>Payment status</strong><br>${status}</div>
          <div><strong>Payment date / reference</strong><br>${escapeHtml(paymentDate)} / ${paymentReference}</div>
        </div>
        <table>
          <thead><tr><th>Pay component</th><th>Amount</th></tr></thead>
          <tbody>
            ${rows.map(([label, amount]) => `<tr><td>${label}</td><td>${formatCurrency(Number(amount))}</td></tr>`).join('')}
            <tr class="total"><td>Gross earnings</td><td>${formatCurrency(payslip.grossEarnings)}</td></tr>
            <tr class="total"><td>Total deductions</td><td>${formatCurrency(-payslip.totalDeductions)}</td></tr>
          </tbody>
        </table>
        <div class="net">Net salary: ${formatCurrency(payslip.netSalary)}</div>
        <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script>
      </body>
    </html>`);
  printWindow.document.close();
}
