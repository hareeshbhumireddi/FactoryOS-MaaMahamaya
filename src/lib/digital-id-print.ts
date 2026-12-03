export interface PrintableDigitalIdCard {
  companyName: string;
  companyCode: string;
  companyLocation?: string | null;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  joiningDateFormatted: string;
  experienceLabel: string;
  employmentType: string;
  status: string;
  siteName?: string | null;
  photoDataUrl?: string | null;
  qrDataUrl: string;
  verifyUrl: string;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch] || ch);
}

export function printDigitalIdCard(card: PrintableDigitalIdCard) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Allow popups in your browser to print or download your Digital ID Card.');
  }
  printWindow.opener = null;

  const initials = escapeHtml(
    card.fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'EM',
  );

  const isActive = card.status === 'Active';

  printWindow.document.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Digital Employee ID Card — ${escapeHtml(card.employeeCode)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f1f5f9;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
      color: #0f172a;
    }
    .id-card {
      width: 360px;
      background: #0f172a;
      color: #f8fafc;
      border-radius: 18px;
      overflow: hidden;
      border: 1px solid #334155;
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.35);
    }
    .header {
      background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%);
      padding: 18px 20px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand-title { font-size: 13px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #ffffff; }
    .brand-sub { font-size: 10px; color: #93c5fd; margin-top: 2px; }
    .badge {
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      background: ${isActive ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'};
      color: ${isActive ? '#34d399' : '#f87171'};
      border: 1px solid ${isActive ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'};
    }
    .body { padding: 20px; }
    .profile-row { display: flex; align-items: center; gap: 14px; margin-bottom: 18px; }
    .avatar {
      width: 68px; height: 68px; border-radius: 14px;
      background: linear-gradient(135deg, #2563eb, #06b6d4);
      display: flex; align-items: center; justify-content: center;
      font-size: 22px; font-weight: 800; color: white; overflow: hidden; flex-shrink: 0;
      border: 2px solid rgba(255,255,255,0.2);
    }
    .avatar img { width: 100%; height: 100%; object-fit: cover; }
    .emp-name { font-size: 17px; font-weight: 700; color: #ffffff; }
    .emp-desig { font-size: 12px; color: #93c5fd; font-weight: 600; margin-top: 2px; }
    .emp-code { font-family: monospace; font-size: 11px; color: #cbd5e1; margin-top: 4px; }
    .grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
      background: rgba(15, 23, 42, 0.7); border: 1px solid #1e293b;
      border-radius: 12px; padding: 12px; margin-bottom: 16px;
    }
    .field-label { font-size: 9px; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.05em; }
    .field-value { font-size: 11px; font-weight: 600; color: #f1f5f9; margin-top: 2px; }
    .qr-section {
      background: #ffffff; color: #0f172a; border-radius: 12px; padding: 12px;
      display: flex; align-items: center; gap: 12px;
    }
    .qr-section img { width: 88px; height: 88px; display: block; }
    .qr-text h4 { font-size: 11px; font-weight: 700; }
    .qr-text p { font-size: 10px; color: #475569; margin-top: 3px; line-height: 1.35; }
    .footer {
      padding: 10px 20px; background: #020617; font-size: 9px; color: #64748b;
      display: flex; justify-content: space-between;
    }
    .no-print { margin-top: 16px; display: flex; gap: 10px; }
    .btn { padding: 8px 16px; border-radius: 8px; border: none; font-size: 12px; font-weight: 600; cursor: pointer; background: #2563eb; color: #fff; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .no-print { display: none !important; }
      .id-card { box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="id-card">
    <div class="header">
      <div>
        <div class="brand-title">${escapeHtml(card.companyName)}</div>
        <div class="brand-sub">FactoryOS Verified Personnel Card</div>
      </div>
      <span class="badge">${escapeHtml(card.status)}</span>
    </div>
    <div class="body">
      <div class="profile-row">
        <div class="avatar">
          ${card.photoDataUrl ? `<img src="${card.photoDataUrl}" alt="${escapeHtml(card.fullName)}" />` : initials}
        </div>
        <div>
          <div class="emp-name">${escapeHtml(card.fullName)}</div>
          <div class="emp-desig">${escapeHtml(card.designation)}</div>
          <div class="emp-code">ID: ${escapeHtml(card.employeeCode)}</div>
        </div>
      </div>
      <div class="grid">
        <div>
          <div class="field-label">Department</div>
          <div class="field-value">${escapeHtml(card.department)}</div>
        </div>
        <div>
          <div class="field-label">Employment</div>
          <div class="field-value">${escapeHtml(card.employmentType)}</div>
        </div>
        <div>
          <div class="field-label">Joining Date</div>
          <div class="field-value">${escapeHtml(card.joiningDateFormatted)}</div>
        </div>
        <div>
          <div class="field-label">Tenure</div>
          <div class="field-value">${escapeHtml(card.experienceLabel)}</div>
        </div>
        ${card.siteName ? `<div style="grid-column: span 2;">
          <div class="field-label">Assigned Site</div>
          <div class="field-value">${escapeHtml(card.siteName)}</div>
        </div>` : ''}
      </div>
      <div class="qr-section">
        <img src="${card.qrDataUrl}" alt="Verification QR" />
        <div class="qr-text">
          <h4>QR Employment Verification</h4>
          <p>Scan to validate active employment status via FactoryOS secure verification gate. Contains no sensitive personal IDs.</p>
        </div>
      </div>
    </div>
    <div class="footer">
      <span>${escapeHtml(card.companyCode)}</span>
      <span>Issued by FactoryOS AI</span>
    </div>
  </div>
  <div class="no-print">
    <button class="btn" onclick="window.print()">Print / Save PDF</button>
  </div>
</body>
</html>`);
  printWindow.document.close();
}
