import { PrismaClient } from '@prisma/client';
import { computeSha256Chain } from '../src/services/auditService.js';

export const DEFAULT_ORG_ID = 'ORG-AARAV-01';

export const SEED_USERS = [
  {
    id: 'USR-FIN-MGR-01',
    organisationId: DEFAULT_ORG_ID,
    name: 'Poumitra Kar',
    email: 'poumitra@aaravindustrial.in',
    role: 'FINANCE_MANAGER',
    title: 'Finance Manager',
    avatarInitials: 'PK',
    canApprove: true,
  },
  {
    id: 'USR-FIN-ANA-02',
    organisationId: DEFAULT_ORG_ID,
    name: 'Vineet Mishra',
    email: 'vineet@aaravindustrial.in',
    role: 'FINOPS_ANALYST',
    title: 'FinOps Analyst',
    avatarInitials: 'VM',
    canApprove: false,
  },
  {
    id: 'USR-CTRL-03',
    organisationId: DEFAULT_ORG_ID,
    name: 'Prangya Priyadarshinii',
    email: 'prangya@aaravindustrial.in',
    role: 'CONTROLLER',
    title: 'Financial Controller',
    avatarInitials: 'PP',
    canApprove: true,
  },
  {
    id: 'USR-FIN-ANA-04',
    organisationId: DEFAULT_ORG_ID,
    name: 'Sambit Pattnaik',
    email: 'sambit@aaravindustrial.in',
    role: 'FINOPS_ANALYST',
    title: 'FinOps Analyst',
    avatarInitials: 'SP',
    canApprove: false,
  },
  {
    id: 'USR-AGENT-RES',
    organisationId: DEFAULT_ORG_ID,
    name: 'Resolution Agent',
    email: 'resolution-agent@finops.internal',
    role: 'SYSTEM_AGENT',
    title: 'Automated Resolution Agent',
    avatarInitials: 'RA',
    canApprove: false,
  },
];

const PURCHASE_ORDERS = [
  { id: 'PO-001', poNumber: 'PO-2026-1135', date: '2026-11-22', deliveryDate: '2026-12-04', supplierName: 'TATA Steel Downstream Products', category: 'HR Coils & Sheet Metal', orderedQty: 20, receivedQty: 20, unitRate: 63000, taxAmount: 226800, totalAmount: 1486800, status: 'matched', grnNumber: 'GRN-2026-0918', period: '2026-12' },
  { id: 'PO-002', poNumber: 'PO-2026-1131', date: '2026-11-25', deliveryDate: '2026-12-05', supplierName: 'Shree Ganesh Packaging', category: 'Export Corrugated Cartons', orderedQty: 4500, receivedQty: 4500, unitRate: 60, taxAmount: 48600, totalAmount: 318600, status: 'matched', grnNumber: 'GRN-2026-0915', period: '2026-12' },
  { id: 'PO-003', poNumber: 'PO-2026-1102', date: '2026-11-18', deliveryDate: '2026-11-30', supplierName: 'Kalyani Steel & Alloys', category: 'EN24 Alloy Steel Bars', orderedQty: 1000, receivedQty: 1000, unitRate: 800, taxAmount: 144000, totalAmount: 944000, status: 'matched', grnNumber: 'GRN-2026-0901', period: '2026-12' },
  { id: 'PO-004', poNumber: 'PO-2026-1098', date: '2026-11-16', deliveryDate: '2026-12-03', supplierName: 'Bharat Precision Castings Pvt. Ltd.', category: 'Machined Ductile Castings', orderedQty: 300, receivedQty: 300, unitRate: 1500, taxAmount: 81000, totalAmount: 531000, status: 'partial', grnNumber: 'GRN-2026-0907', period: '2026-12' },
  { id: 'PO-005', poNumber: 'PO-2026-1104', date: '2026-11-19', deliveryDate: '2026-12-02', supplierName: 'Kalyani Steel & Alloys', category: 'Bright Drawn Round Bars', orderedQty: 400, receivedQty: 400, unitRate: 815, taxAmount: 58680, totalAmount: 384680, status: 'duplicate', grnNumber: 'GRN-2026-0903', period: '2026-12' },
  { id: 'PO-006', poNumber: 'PO-2026-1112', date: '2026-11-20', deliveryDate: '2026-12-01', supplierName: 'Apex Pneumatics India', category: 'Pneumatic Actuator Assemblies', orderedQty: 500, receivedQty: 460, unitRate: 1200, taxAmount: 108000, totalAmount: 708000, status: 'partial', grnNumber: 'GRN-2026-0891', period: '2026-12' },
  { id: 'PO-007', poNumber: 'PO-2026-1118', date: '2026-11-24', deliveryDate: '2026-12-04', supplierName: 'Mehta Electricals & Switchgear', category: 'MCC Panel & Relay Modules', orderedQty: 25, receivedQty: 25, unitRate: 28559.32, taxAmount: 128516.95, totalAmount: 842500, status: 'partial', grnNumber: 'GRN-2026-0912', period: '2026-12' },
  { id: 'PO-008', poNumber: 'PO-2026-1121', date: '2026-11-26', deliveryDate: '2026-12-01', supplierName: 'Navrang Logistics & Freight', category: 'Interstate FTL Linehaul', orderedQty: 6, receivedQty: 6, unitRate: 25000, taxAmount: 27000, totalAmount: 177000, status: 'matched', grnNumber: 'GRN-2026-0895', period: '2026-12' },
  { id: 'PO-009', poNumber: 'PO-2026-1091', date: '2026-11-12', deliveryDate: '2026-11-29', supplierName: 'Vardhman Fasteners & Bolts', category: 'High-Tensile M16/M20 Bolts', orderedQty: 12000, receivedQty: 12000, unitRate: 30, taxAmount: 64800, totalAmount: 424800, status: 'matched', grnNumber: 'GRN-2026-0884', period: '2026-12' },
  { id: 'PO-010', poNumber: 'PO-2026-1088', date: '2026-11-10', deliveryDate: '2026-11-27', supplierName: 'Precision CNC Tooling Works', category: 'Carbide Inserts & Holders', orderedQty: 200, receivedQty: 200, unitRate: 2900, taxAmount: 104400, totalAmount: 684400, status: 'matched', grnNumber: 'GRN-2026-0879', period: '2026-12' },
  { id: 'PO-011', poNumber: 'PO-2026-1129', date: '2026-11-29', deliveryDate: '2026-12-07', supplierName: 'Surya Industrial Lubricants', category: 'ISO VG 68 Hydraulic Oil (210L)', orderedQty: 200, receivedQty: 200, unitRate: 1380, taxAmount: 49680, totalAmount: 325680, status: 'unmatched', grnNumber: 'GRN-2026-0922', period: '2026-12' },
  { id: 'PO-012', poNumber: 'PO-2026-1060', date: '2026-11-02', deliveryDate: '2026-11-17', supplierName: 'Navrang Logistics & Freight', category: 'Pune–Ahmedabad Contract Freight', orderedQty: 6, receivedQty: 6, unitRate: 30000, taxAmount: 32400, totalAmount: 212400, status: 'matched', grnNumber: 'GRN-2026-0840', period: '2026-11' },
  { id: 'PO-013', poNumber: 'PO-2026-1051', date: '2026-10-28', deliveryDate: '2026-11-13', supplierName: 'TATA Steel Downstream Products', category: 'CRCA Steel Sheets', orderedQty: 14, receivedQty: 14, unitRate: 70000, taxAmount: 176400, totalAmount: 1156400, status: 'matched', grnNumber: 'GRN-2026-0828', period: '2026-11' },
  { id: 'PO-014', poNumber: 'PO-2026-1042', date: '2026-10-24', deliveryDate: '2026-11-14', supplierName: 'Shree Ganesh Packaging', category: 'Heavy Duty Wooden Pallets', orderedQty: 230, receivedQty: 230, unitRate: 508.47, taxAmount: 21051.9, totalAmount: 138000, status: 'unmatched', grnNumber: 'GRN-2026-0831', period: '2026-11' },
  { id: 'PO-015', poNumber: 'PO-2026-1047', date: '2026-10-26', deliveryDate: '2026-11-11', supplierName: 'Bharat Precision Castings Pvt. Ltd.', category: 'Machined Ductile Castings', orderedQty: 260, receivedQty: 260, unitRate: 1500, taxAmount: 70200, totalAmount: 460200, status: 'matched', grnNumber: 'GRN-2026-0825', period: '2026-11' },
];

const EXCEPTIONS = [
  {
    id: 'EXC-2026-0418',
    reconciliationRunId: 'REC-2026-1211',
    title: 'TDS u/s 194C Deduction Variance on Job-Work Casting Invoice',
    category: 'TDS Mismatch',
    severity: 'medium',
    status: 'pending_approval',
    supplierName: 'Bharat Precision Castings Pvt. Ltd.',
    invoiceId: 'INV-004',
    invoiceNumber: 'INV-BPC-4412',
    poNumber: 'PO-2026-1098',
    expectedAmount: 531000,
    actualAmount: 522000,
    discrepancyAmount: 9000,
    detectedAt: '2026-12-11T09:14:22+05:30',
    period: '2026-12',
    evidence: [
      'Invoice INV-BPC-4412 base taxable value is ₹4,50,000.00 + 18% GST (₹81,000.00) = ₹5,31,000.00.',
      'Bank UTR HDFCN520261208114092 settled ₹5,22,000.00; remittance narration explicitly specifies "NET TDS".',
      'Discrepancy of ₹9,000.00 equals exactly 2.00% of taxable base ₹4,50,000.00 (Section 194C corporate contractor rate).',
      'Vendor PAN AABCB9182K validated against TRACES master; prior invoice INV-BPC-4309 was pure material supply (0% TDS).',
    ],
    suspectedRootCause:
      'Treasury remitted net of 2% TDS (₹9,000.00) for machining job-work under Section 194C, while TallyPrime AP ledger booked gross invoice ₹5,31,000.00 without auto-splitting the TDS Payable credit entry.',
    agentConfidence: 96,
    confidenceExplanation:
      'Exact mathematical match (₹9,000.00 = 2.00% × ₹4,50,000.00), corroborated by bank narration "NET TDS" and HSN 7325 contract machining classification.',
    proposedResolution:
      'Post a ₹9,000.00 TDS Payable (194C) journal adjustment against INV-BPC-4412 and mark UTR HDFCN520261208114092 as fully reconciled.',
    proposedActionType: 'TDS Ledger Adjustment',
    timeline: [
      { id: 'ST-418-1', timestamp: '2026-12-11T09:12:04+05:30', agent: 'Data Ingestion Agent', action: 'Ingested HDFC Corporate Statement & Tally AP Voucher', detail: 'Parsed UTR HDFCN520261208114092 (₹5,22,000.00) and matched vendor GSTIN 27AABCB9182K1Z9.', toolCall: 'bank_feed.fetch_utr("HDFCN520261208114092")', status: 'completed' },
      { id: 'ST-418-2', timestamp: '2026-12-11T09:12:38+05:30', agent: 'Reconciliation Agent', action: 'Flagged ₹9,000.00 Partial Match Beyond ₹50 Tolerance', detail: 'Matched INV-BPC-4412 (₹5,31,000.00) to PO-2026-1098 (₹5,31,000.00); bank debit short by ₹9,000.00.', toolCall: 'recon_engine.compare_three_way("INV-BPC-4412")', status: 'warning' },
      { id: 'ST-418-3', timestamp: '2026-12-11T09:13:41+05:30', agent: 'Investigation Agent', action: 'Verified 2% Section 194C TDS Pattern & PAN Status', detail: 'Confirmed ₹9,000.00 = 2% of ₹4,50,000.00 taxable base. Verified vendor PAN active and non-197 lower deduction.', toolCall: 'tax_rules.compute_tds_194c(base=450000, entity="company")', status: 'completed' },
      { id: 'ST-418-4', timestamp: '2026-12-11T09:14:22+05:30', agent: 'Resolution Agent', action: 'Drafted Journal Voucher & Requested Finance Manager Approval', detail: 'Prepared JV-TDS-194C-4412 under APR-2026-0192.', toolCall: 'approvals.create_request("APR-2026-0192")', status: 'flagged' },
    ],
  },
  {
    id: 'EXC-2026-0417',
    reconciliationRunId: 'REC-2026-1211',
    title: 'Duplicate Supplier Invoice Submitted Against Paid PO-2026-1104',
    category: 'Duplicate Invoice',
    severity: 'critical',
    status: 'pending_approval',
    supplierName: 'Kalyani Steel & Alloys',
    invoiceId: 'INV-006',
    invoiceNumber: 'INV-KSA-8841-R',
    poNumber: 'PO-2026-1104',
    expectedAmount: 384680,
    actualAmount: 769360,
    discrepancyAmount: 384680,
    detectedAt: '2026-12-11T09:15:10+05:30',
    period: '2026-12',
    evidence: [
      'Original invoice INV-KSA-8841 (dated 03 Dec 2026) for ₹3,84,680.00 was settled in full via ICICI RTGS ICICR520261207992104 on 07 Dec 2026.',
      'Second invoice INV-KSA-8841-R (dated 07 Dec 2026) references identical PO-2026-1104, identical GRN-2026-0903 (400 units @ ₹815), and identical total ₹3,84,680.00.',
      'OCR comparison of PDF line items shows 99.4% structural overlap with "-R" suffix appended in supplier ERP re-export.',
      'Duplicate invoice is currently queued in Dec 12 payment batch — blocking prevents ₹3,84,680.00 double payout.',
    ],
    suspectedRootCause:
      'Vendor accounts receivable re-issued INV-KSA-8841 with "-R" suffix after initial e-mail bounce, and AP clerk ingested both PDFs against the single GRN-2026-0903.',
    agentConfidence: 98,
    confidenceExplanation:
      'Same supplier GSTIN (27AAACK3920D1Z8), same PO-2026-1104, single GRN-2026-0903, and exact ₹3,84,680.00 duplicate value already paid via UTR ICICR520261207992104.',
    proposedResolution:
      'Quarantine INV-KSA-8841-R as Duplicate, place hard payment block in TallyPrime AP batch, and notify Kalyani Steel AR desk.',
    proposedActionType: 'Duplicate Payment Block',
    timeline: [
      { id: 'ST-417-1', timestamp: '2026-12-11T09:12:19+05:30', agent: 'Data Ingestion Agent', action: 'Extracted Invoice INV-KSA-8841-R Metadata', detail: 'Parsed GSTIN 27AAACK3920D1Z8, PO-2026-1104, and line total ₹3,84,680.00 from vendor PDF.', toolCall: 'ocr_parser.extract_tax_invoice("INV-KSA-8841-R.pdf")', status: 'completed' },
      { id: 'ST-417-2', timestamp: '2026-12-11T09:13:02+05:30', agent: 'Reconciliation Agent', action: 'Triggered 45-Day Duplicate Fingerprint Collision', detail: 'Detected 100% amount & PO collision with settled invoice INV-KSA-8841 (UTR ICICR520261207992104).', toolCall: 'dup_guard.check_collision(po="PO-2026-1104", amt=384680)', status: 'flagged' },
      { id: 'ST-417-3', timestamp: '2026-12-11T09:14:15+05:30', agent: 'Investigation Agent', action: 'Verified Single GRN Receipt & Payment Settlement', detail: 'Warehouse GRN-2026-0903 confirms only 1 consignment (400 units) received. Second invoice has zero backing GRN.', toolCall: 'erp_grn.lookup_by_po("PO-2026-1104")', status: 'completed' },
      { id: 'ST-417-4', timestamp: '2026-12-11T09:15:10+05:30', agent: 'Resolution Agent', action: 'Staged Payment Block & Escalated for Human Sign-Off', detail: 'Placed soft hold on INV-KSA-8841-R and submitted APR-2026-0191.', toolCall: 'approvals.create_request("APR-2026-0191")', status: 'flagged' },
    ],
  },
  {
    id: 'EXC-2026-0416',
    reconciliationRunId: 'REC-2026-1211',
    title: 'Short Supply Variance: Billed 500 Units vs GRN Received 460 Units',
    category: 'Short Supply',
    severity: 'high',
    status: 'pending_approval',
    supplierName: 'Apex Pneumatics India',
    invoiceId: 'INV-007',
    invoiceNumber: 'INV-API-2094',
    poNumber: 'PO-2026-1112',
    expectedAmount: 651360,
    actualAmount: 708000,
    discrepancyAmount: 56640,
    detectedAt: '2026-12-11T09:16:04+05:30',
    period: '2026-12',
    evidence: [
      'PO-2026-1112 ordered 500 Pneumatic Actuator Assemblies @ ₹1,200.00 + 18% GST = ₹7,08,000.00.',
      'Store GRN-2026-0891 recorded physical receipt of 460 units only (40 units short-delivered; damaged carton note attached).',
      'Supplier billed full 500 units (₹7,08,000.00), while Treasury paid pro-rata for 460 accepted units (₹6,51,360.00 via UTR SBINR520261206771203).',
      'Unresolved ₹56,640.00 balance remains open in vendor AP ageing (₹48,000.00 base + ₹8,640.00 GST).',
    ],
    suspectedRootCause:
      'Supplier generated e-Invoice from dispatch order before transporter offloading short-count was logged on GRN-2026-0891.',
    agentConfidence: 94,
    confidenceExplanation:
      '40 missing units × ₹1,200 × 1.18 GST = ₹56,640.00, matching the exact difference between INV-API-2094 (₹7,08,000.00) and RTGS payout (₹6,51,360.00).',
    proposedResolution:
      'Issue formal Debit Note DN-2026-118 for ₹56,640.00 (40 units short supply + GST ITC reversal) and close INV-API-2094 balance.',
    proposedActionType: 'Debit Note Issuance',
    timeline: [
      { id: 'ST-416-1', timestamp: '2026-12-11T09:13:12+05:30', agent: 'Reconciliation Agent', action: 'Detected ₹56,640.00 Invoice-to-Payment Shortfall', detail: 'UTR SBINR520261206771203 (₹6,51,360.00) covers 92% of INV-API-2094 (₹7,08,000.00).', toolCall: 'recon_engine.match_utr("SBINR520261206771203")', status: 'warning' },
      { id: 'ST-416-2', timestamp: '2026-12-11T09:14:48+05:30', agent: 'Investigation Agent', action: 'Cross-Checked Store GRN-2026-0891 Quantity Logs', detail: 'Identified 460/500 units received. Computed exact pro-rata value ₹6,51,360.00.', toolCall: 'erp_grn.compare_qty(po="PO-2026-1112", grn="GRN-2026-0891")', status: 'completed' },
      { id: 'ST-416-3', timestamp: '2026-12-11T09:16:04+05:30', agent: 'Resolution Agent', action: 'Generated Debit Note Draft DN-2026-118 for Approval', detail: 'Prepared ₹56,640.00 GST-compliant Debit Note draft under APR-2026-0190.', toolCall: 'approvals.create_request("APR-2026-0190")', status: 'flagged' },
    ],
  },
  {
    id: 'EXC-2026-0415',
    reconciliationRunId: 'REC-2026-1211',
    title: 'Single RTGS Batch Remittance Covering Two Split Supplier Invoices',
    category: 'Batch Split',
    severity: 'low',
    status: 'pending_approval',
    supplierName: 'Mehta Electricals & Switchgear',
    invoiceId: 'INV-008',
    invoiceNumber: 'INV-MES-301 + INV-MES-302',
    poNumber: 'PO-2026-1118',
    expectedAmount: 842500,
    actualAmount: 842500,
    discrepancyAmount: 0,
    detectedAt: '2026-12-11T09:16:45+05:30',
    period: '2026-12',
    evidence: [
      'Bank UTR HDFCR520261209883412 shows single RTGS transfer of ₹8,42,500.00 to Mehta Electricals & Switchgear.',
      'PO-2026-1118 (₹8,42,500.00) was split by vendor into two partial shipments: INV-MES-301 (₹5,12,500.00) and INV-MES-302 (₹3,30,000.00).',
      'Sum of INV-MES-301 + INV-MES-302 = ₹8,42,500.00 (₹0.00 net variance).',
    ],
    suspectedRootCause:
      'Auto-matcher uses 1:1 UTR-to-Invoice pairing by default; multi-invoice batch allocation requires approval when combined total exceeds ₹25,000 policy limit.',
    agentConfidence: 99,
    confidenceExplanation:
      'Exact rupee-to-rupee sum (₹5,12,500.00 + ₹3,30,000.00 = ₹8,42,500.00) against identical PO-2026-1118 and GSTIN 27AABCM2289P1Z1.',
    proposedResolution:
      'Allocate UTR HDFCR520261209883412 across INV-MES-301 (₹5,12,500.00) and INV-MES-302 (₹3,30,000.00) and mark both Matched.',
    proposedActionType: 'Multi-Invoice Allocation',
    timeline: [
      { id: 'ST-415-1', timestamp: '2026-12-11T09:14:02+05:30', agent: 'Reconciliation Agent', action: 'Matched First Invoice INV-MES-301 Partially', detail: 'Remaining ₹3,30,000.00 unallocated on UTR HDFCR520261209883412.', toolCall: 'recon_engine.match_utr("HDFCR520261209883412")', status: 'warning' },
      { id: 'ST-415-2', timestamp: '2026-12-11T09:15:30+05:30', agent: 'Investigation Agent', action: 'Discovered Second Open Invoice INV-MES-302 Under Same PO', detail: 'Combinatorial subset match yielded ₹0.00 residual across INV-MES-301 & INV-MES-302.', toolCall: 'recon_engine.subset_sum_match("TXN-DEC-003")', status: 'completed' },
      { id: 'ST-415-3', timestamp: '2026-12-11T09:16:45+05:30', agent: 'Resolution Agent', action: 'Requested Multi-Invoice Split Allocation Approval', detail: 'Created APR-2026-0189 per ₹25,000+ many-to-one policy.', toolCall: 'approvals.create_request("APR-2026-0189")', status: 'flagged' },
    ],
  },
  {
    id: 'EXC-2026-0414',
    reconciliationRunId: 'REC-2026-1211',
    title: 'Unmatched Bank Debit: RTGS/NEFT Bulk Processing Fee + GST',
    category: 'Bank Fee',
    severity: 'low',
    status: 'open',
    supplierName: 'HDFC Bank Ltd.',
    invoiceId: null,
    invoiceNumber: null,
    poNumber: null,
    expectedAmount: 0,
    actualAmount: 1180,
    discrepancyAmount: 1180,
    detectedAt: '2026-12-11T09:17:08+05:30',
    period: '2026-12',
    evidence: [
      'Bank debit ₹1,180.00 on 05 Dec 2026 (HDFCBKCHG20261205) with narration "RTGS/NEFT BULK PROCESSING FEE + GST DEC".',
      'Matches HDFC Corporate Banking tariff schedule (₹1,000.00 monthly fee + ₹180.00 @ 18% GST).',
      'No supplier invoice exists in AP ledger because bank auto-debits fee directly.',
    ],
    suspectedRootCause:
      'Monthly bank service charges are auto-debited without an incoming vendor tax invoice until monthly bank advice is downloaded.',
    agentConfidence: 97,
    confidenceExplanation:
      'Matches recurring monthly ₹1,180.00 HDFC Corporate CA tariff pattern observed across Oct and Nov 2026 statements.',
    proposedResolution:
      'Book ₹1,000.00 to Bank Charges GL (6140) and ₹180.00 to Input CGST/SGST Receivable, then mark TXN-DEC-007 reconciled.',
    proposedActionType: 'Bank Charge Booking',
    timeline: [
      { id: 'ST-414-1', timestamp: '2026-12-11T09:15:40+05:30', agent: 'Data Ingestion Agent', action: 'Categorized Bank Fee Debit TXN-DEC-007', detail: 'Channel identified as BANK_FEE on HDFC CA ••4821.', toolCall: 'bank_feed.classify_narration("HDFCBKCHG20261205")', status: 'completed' },
      { id: 'ST-414-2', timestamp: '2026-12-11T09:17:08+05:30', agent: 'Investigation Agent', action: 'Verified Recurring Bank Tariff Schedule', detail: 'Matched ₹1,000.00 + 18% GST against prior Nov/Oct bank charge entries. Ready for approval submission.', toolCall: 'gl_history.lookup_recurring("HDFC Bank Charges")', status: 'completed' },
    ],
  },
  {
    id: 'EXC-2026-0413',
    reconciliationRunId: 'REC-2026-1211',
    title: 'Invoice Unit Rate Exceeds Contracted PO-2026-1129 Rate by 5.07%',
    category: 'Rate Variance',
    severity: 'high',
    status: 'investigating',
    supplierName: 'Surya Industrial Lubricants',
    invoiceId: 'INV-013',
    invoiceNumber: 'INV-SIL-774',
    poNumber: 'PO-2026-1129',
    expectedAmount: 325680,
    actualAmount: 342200,
    discrepancyAmount: 16520,
    detectedAt: '2026-12-11T09:18:15+05:30',
    period: '2026-12',
    evidence: [
      'PO-2026-1129 contracted 200 drums ISO VG 68 Hydraulic Oil @ ₹1,380.00/drum (₹2,76,000 base + ₹49,680 GST = ₹3,25,680.00).',
      'Supplier invoice INV-SIL-774 billed 200 drums @ ₹1,450.00/drum (₹2,90,000 base + ₹52,200 GST = ₹3,42,200.00).',
      'No approved PO amendment exists in procurement system; payment has not been released.',
    ],
    suspectedRootCause:
      'Supplier applied Dec base-oil price revision without an approved PO rate amendment from Aarav Industrial procurement.',
    agentConfidence: 92,
    confidenceExplanation:
      'Line-item unit rate comparison shows exact +₹70.00/unit variance across 200 units (₹14,000 base + ₹2,520 GST = ₹16,520.00).',
    proposedResolution:
      'Place INV-SIL-774 on Vendor Rate Hold, block full payment release, and request revised credit note or procurement PO amendment.',
    proposedActionType: 'Vendor Rate Hold',
    timeline: [
      { id: 'ST-413-1', timestamp: '2026-12-11T09:16:20+05:30', agent: 'Reconciliation Agent', action: 'Flagged Unmatched Invoice INV-SIL-774 Against PO-2026-1129', detail: 'Invoice amount ₹3,42,200.00 exceeds PO value ₹3,25,680.00 by ₹16,520.00.', toolCall: 'recon_engine.compare_po_invoice("PO-2026-1129", "INV-SIL-774")', status: 'warning' },
      { id: 'ST-413-2', timestamp: '2026-12-11T09:18:15+05:30', agent: 'Investigation Agent', action: 'Confirmed Zero PO Amendment History in Procurement Log', detail: 'Checked ERP PO revision history; rate remained ₹1,380.00. Awaiting Finance Manager decision.', toolCall: 'erp_po.check_amendments("PO-2026-1129")', status: 'completed' },
    ],
  },
  {
    id: 'EXC-2026-0411',
    reconciliationRunId: 'REC-2026-1130',
    title: 'TDS u/s 194C Reconciliation — Navrang Logistics Nov Freight',
    category: 'TDS Mismatch',
    severity: 'medium',
    status: 'resolved',
    supplierName: 'Navrang Logistics & Freight',
    invoiceId: 'INV-014',
    invoiceNumber: 'INV-NLF-119',
    poNumber: 'PO-2026-1060',
    expectedAmount: 212400,
    actualAmount: 208800,
    discrepancyAmount: 3600,
    detectedAt: '2026-11-26T11:04:10+05:30',
    period: '2026-11',
    evidence: [
      'Invoice INV-NLF-119 total ₹2,12,400.00 (₹1,80,000 base + ₹32,400 GST).',
      'NEFT AXISN520261124661098 paid ₹2,08,800.00 after 2% Section 194C TDS (₹3,600.00).',
    ],
    suspectedRootCause: 'TDS u/s 194C deducted at payment time without automated journal split.',
    agentConfidence: 98,
    confidenceExplanation: 'Exact 2% TDS match on ₹1,80,000 base freight value.',
    proposedResolution: 'Post ₹3,600.00 TDS 194C ledger entry and verify reconciliation.',
    proposedActionType: 'TDS Ledger Adjustment',
    verificationResult: 'Verified: JV-TDS-194C-119 posted in TallyPrime; GSTR-2B & 26AS aligned.',
    timeline: [
      { id: 'ST-411-1', timestamp: '2026-11-26T11:04:10+05:30', agent: 'Investigation Agent', action: 'Confirmed ₹3,600.00 TDS u/s 194C Deduction', detail: '2% of ₹1,80,000.00 matched bank shortfall.', status: 'completed' },
      { id: 'ST-411-2', timestamp: '2026-11-26T14:22:09+05:30', agent: 'Resolution Agent', action: 'Executed Approved TDS Journal Entry', detail: 'Posted JV-TDS-194C-119 after Ananya Deshmukh approval and verified zero residual balance.', status: 'completed' },
    ],
  },
  {
    id: 'EXC-2026-0409',
    reconciliationRunId: 'REC-2026-1130',
    title: 'Uncontracted Freight Surcharge on Wooden Pallet Delivery',
    category: 'Rate Variance',
    severity: 'medium',
    status: 'rejected',
    supplierName: 'Shree Ganesh Packaging',
    invoiceId: 'INV-017',
    invoiceNumber: 'INV-SGP-510',
    poNumber: 'PO-2026-1042',
    expectedAmount: 138000,
    actualAmount: 145000,
    discrepancyAmount: 7000,
    detectedAt: '2026-11-19T16:12:00+05:30',
    period: '2026-11',
    evidence: [
      'PO-2026-1042 specified FOR-destination pricing (₹1,38,000.00).',
      'Vendor added ₹7,000.00 surcharge on INV-SGP-510.',
    ],
    suspectedRootCause: 'Vendor billed freight separately despite FOR-destination PO terms.',
    agentConfidence: 89,
    confidenceExplanation: 'PO terms clause 4 mandates freight-inclusive pricing.',
    proposedResolution: 'Accept ₹7,000.00 one-time freight variance to expedite closure.',
    proposedActionType: 'Vendor Rate Hold',
    verificationResult: 'Adjustment rejected by Finance Manager; supplier asked to issue revised ₹1,38,000 invoice.',
    timeline: [
      { id: 'ST-409-1', timestamp: '2026-11-19T16:12:00+05:30', agent: 'Investigation Agent', action: 'Identified ₹7,000.00 Uncontracted Surcharge', detail: 'Flagged discrepancy against PO-2026-1042 FOR-destination terms.', status: 'warning' },
      { id: 'ST-409-2', timestamp: '2026-11-20T10:15:33+05:30', agent: 'Orchestrator Agent', action: 'Recorded Finance Manager Rejection', detail: 'Proposal rejected: supplier must reissue compliant invoice without surcharge.', status: 'flagged' },
    ],
  },
];

const INVOICES = [
  { id: 'INV-001', invoiceNumber: 'INV-TSD-9021', date: '2026-12-05', dueDate: '2026-12-20', supplierName: 'TATA Steel Downstream Products', supplierGstin: '27AAACT2727Q1ZW', poId: 'PO-001', poNumber: 'PO-2026-1135', baseAmount: 1260000, gstAmount: 226800, totalAmount: 1486800, tdsApplicable: 0, status: 'matched', hsnSac: '7208', period: '2026-12', exceptionId: null },
  { id: 'INV-002', invoiceNumber: 'INV-SGP-598', date: '2026-12-06', dueDate: '2026-12-21', supplierName: 'Shree Ganesh Packaging', supplierGstin: '27AAECS7142M1Z2', poId: 'PO-002', poNumber: 'PO-2026-1131', baseAmount: 270000, gstAmount: 48600, totalAmount: 318600, tdsApplicable: 0, status: 'matched', hsnSac: '4819', period: '2026-12', exceptionId: null },
  { id: 'INV-003', invoiceNumber: 'INV-KSA-8790', date: '2026-12-01', dueDate: '2026-12-16', supplierName: 'Kalyani Steel & Alloys', supplierGstin: '27AAACK3920D1Z8', poId: 'PO-003', poNumber: 'PO-2026-1102', baseAmount: 800000, gstAmount: 144000, totalAmount: 944000, tdsApplicable: 0, status: 'matched', hsnSac: '7214', period: '2026-12', exceptionId: null },
  { id: 'INV-004', invoiceNumber: 'INV-BPC-4412', date: '2026-12-04', dueDate: '2026-12-19', supplierName: 'Bharat Precision Castings Pvt. Ltd.', supplierGstin: '27AABCB9182K1Z9', poId: 'PO-004', poNumber: 'PO-2026-1098', baseAmount: 450000, gstAmount: 81000, totalAmount: 531000, tdsApplicable: 9000, status: 'partial', hsnSac: '7325', period: '2026-12', exceptionId: 'EXC-2026-0418' },
  { id: 'INV-005', invoiceNumber: 'INV-KSA-8841', date: '2026-12-03', dueDate: '2026-12-18', supplierName: 'Kalyani Steel & Alloys', supplierGstin: '27AAACK3920D1Z8', poId: 'PO-005', poNumber: 'PO-2026-1104', baseAmount: 326000, gstAmount: 58680, totalAmount: 384680, tdsApplicable: 0, status: 'matched', hsnSac: '7214', period: '2026-12', exceptionId: null },
  { id: 'INV-006', invoiceNumber: 'INV-KSA-8841-R', date: '2026-12-07', dueDate: '2026-12-22', supplierName: 'Kalyani Steel & Alloys', supplierGstin: '27AAACK3920D1Z8', poId: 'PO-005', poNumber: 'PO-2026-1104', baseAmount: 326000, gstAmount: 58680, totalAmount: 384680, tdsApplicable: 0, status: 'duplicate', hsnSac: '7214', period: '2026-12', exceptionId: 'EXC-2026-0417' },
  { id: 'INV-007', invoiceNumber: 'INV-API-2094', date: '2026-12-02', dueDate: '2026-12-17', supplierName: 'Apex Pneumatics India', supplierGstin: '27AAACA8411H1Z3', poId: 'PO-006', poNumber: 'PO-2026-1112', baseAmount: 600000, gstAmount: 108000, totalAmount: 708000, tdsApplicable: 0, status: 'partial', hsnSac: '8412', period: '2026-12', exceptionId: 'EXC-2026-0416' },
  { id: 'INV-008', invoiceNumber: 'INV-MES-301', date: '2026-12-04', dueDate: '2026-12-19', supplierName: 'Mehta Electricals & Switchgear', supplierGstin: '27AABCM2289P1Z1', poId: 'PO-007', poNumber: 'PO-2026-1118', baseAmount: 434322.03, gstAmount: 78177.97, totalAmount: 512500, tdsApplicable: 0, status: 'partial', hsnSac: '8537', period: '2026-12', exceptionId: 'EXC-2026-0415' },
  { id: 'INV-009', invoiceNumber: 'INV-MES-302', date: '2026-12-05', dueDate: '2026-12-20', supplierName: 'Mehta Electricals & Switchgear', supplierGstin: '27AABCM2289P1Z1', poId: 'PO-007', poNumber: 'PO-2026-1118', baseAmount: 279661.02, gstAmount: 50338.98, totalAmount: 330000, tdsApplicable: 0, status: 'partial', hsnSac: '8537', period: '2026-12', exceptionId: 'EXC-2026-0415' },
  { id: 'INV-010', invoiceNumber: 'INV-NLF-134', date: '2026-12-01', dueDate: '2026-12-15', supplierName: 'Navrang Logistics & Freight', supplierGstin: '27AAACN5540E1Z6', poId: 'PO-008', poNumber: 'PO-2026-1121', baseAmount: 150000, gstAmount: 27000, totalAmount: 177000, tdsApplicable: 0, status: 'matched', hsnSac: '9965', period: '2026-12', exceptionId: null },
  { id: 'INV-011', invoiceNumber: 'INV-VFB-6120', date: '2026-11-30', dueDate: '2026-12-15', supplierName: 'Vardhman Fasteners & Bolts', supplierGstin: '27AAACV6190B1Z4', poId: 'PO-009', poNumber: 'PO-2026-1091', baseAmount: 360000, gstAmount: 64800, totalAmount: 424800, tdsApplicable: 0, status: 'matched', hsnSac: '7318', period: '2026-12', exceptionId: null },
  { id: 'INV-012', invoiceNumber: 'INV-PCT-1182', date: '2026-11-28', dueDate: '2026-12-13', supplierName: 'Precision CNC Tooling Works', supplierGstin: '27AABCP4032R1Z7', poId: 'PO-010', poNumber: 'PO-2026-1088', baseAmount: 580000, gstAmount: 104400, totalAmount: 684400, tdsApplicable: 0, status: 'matched', hsnSac: '8207', period: '2026-12', exceptionId: null },
  { id: 'INV-013', invoiceNumber: 'INV-SIL-774', date: '2026-12-08', dueDate: '2026-12-23', supplierName: 'Surya Industrial Lubricants', supplierGstin: '27AAACS8124J1Z5', poId: 'PO-011', poNumber: 'PO-2026-1129', baseAmount: 290000, gstAmount: 52200, totalAmount: 342200, tdsApplicable: 0, status: 'unmatched', hsnSac: '2710', period: '2026-12', exceptionId: 'EXC-2026-0413' },
  { id: 'INV-014', invoiceNumber: 'INV-NLF-119', date: '2026-11-18', dueDate: '2026-12-03', supplierName: 'Navrang Logistics & Freight', supplierGstin: '27AAACN5540E1Z6', poId: 'PO-012', poNumber: 'PO-2026-1060', baseAmount: 180000, gstAmount: 32400, totalAmount: 212400, tdsApplicable: 3600, status: 'matched', hsnSac: '9965', period: '2026-11', exceptionId: 'EXC-2026-0411' },
  { id: 'INV-015', invoiceNumber: 'INV-TSD-8810', date: '2026-11-14', dueDate: '2026-11-29', supplierName: 'TATA Steel Downstream Products', supplierGstin: '27AAACT2727Q1ZW', poId: 'PO-013', poNumber: 'PO-2026-1051', baseAmount: 980000, gstAmount: 176400, totalAmount: 1156400, tdsApplicable: 0, status: 'matched', hsnSac: '7208', period: '2026-11', exceptionId: null },
  { id: 'INV-016', invoiceNumber: 'INV-BPC-4309', date: '2026-11-12', dueDate: '2026-11-27', supplierName: 'Bharat Precision Castings Pvt. Ltd.', supplierGstin: '27AABCB9182K1Z9', poId: 'PO-015', poNumber: 'PO-2026-1047', baseAmount: 390000, gstAmount: 70200, totalAmount: 460200, tdsApplicable: 0, status: 'matched', hsnSac: '7325', period: '2026-11', exceptionId: null },
  { id: 'INV-017', invoiceNumber: 'INV-SGP-510', date: '2026-11-15', dueDate: '2026-11-30', supplierName: 'Shree Ganesh Packaging', supplierGstin: '27AAECS7142M1Z2', poId: 'PO-014', poNumber: 'PO-2026-1042', baseAmount: 122881.36, gstAmount: 22118.64, totalAmount: 145000, tdsApplicable: 0, status: 'unmatched', hsnSac: '4819', period: '2026-11', exceptionId: 'EXC-2026-0409' },
];

const BANK_TXNS = [
  { id: 'TXN-DEC-001', utr: 'HDFCR520261210441209', date: '2026-12-10', valueDate: '2026-12-10', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'TATA Steel Downstream Products', narration: 'RTGS/TATASTEEL/PO-2026-1135/INV-TSD-9021', amount: 1486800, matchedAmount: 1486800, status: 'matched', linkedInvoiceIds: ['INV-001'], linkedPoIds: ['PO-001'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-DEC-002', utr: 'HDFCN520261209772310', date: '2026-12-09', valueDate: '2026-12-09', bankAccount: 'HDFC CA ••4821', channel: 'NEFT', supplierName: 'Shree Ganesh Packaging', narration: 'NEFT/GANESHPKG/CORRUGATED-LOT-12', amount: 318600, matchedAmount: 318600, status: 'matched', linkedInvoiceIds: ['INV-002'], linkedPoIds: ['PO-002'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-DEC-003', utr: 'HDFCR520261209883412', date: '2026-12-09', valueDate: '2026-12-09', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'Mehta Electricals & Switchgear', narration: 'RTGS/MEHTAELEC/BATCH-DEC09', amount: 842500, matchedAmount: 512500, status: 'partial', linkedInvoiceIds: ['INV-008', 'INV-009'], linkedPoIds: ['PO-007'], exceptionId: 'EXC-2026-0415', period: '2026-12' },
  { id: 'TXN-DEC-004', utr: 'HDFCN520261208114092', date: '2026-12-08', valueDate: '2026-12-08', bankAccount: 'HDFC CA ••4821', channel: 'NEFT', supplierName: 'Bharat Precision Castings Pvt. Ltd.', narration: 'NEFT/BHARATCAST/INV-BPC-4412 NET TDS', amount: 522000, matchedAmount: 522000, status: 'partial', linkedInvoiceIds: ['INV-004'], linkedPoIds: ['PO-004'], exceptionId: 'EXC-2026-0418', period: '2026-12' },
  { id: 'TXN-DEC-005', utr: 'ICICR520261207992104', date: '2026-12-07', valueDate: '2026-12-07', bankAccount: 'ICICI CA ••9014', channel: 'RTGS', supplierName: 'Kalyani Steel & Alloys', narration: 'RTGS/KALYANISTEEL/INV-KSA-8841', amount: 384680, matchedAmount: 384680, status: 'duplicate', linkedInvoiceIds: ['INV-005', 'INV-006'], linkedPoIds: ['PO-005'], exceptionId: 'EXC-2026-0417', period: '2026-12' },
  { id: 'TXN-DEC-006', utr: 'SBINR520261206771203', date: '2026-12-06', valueDate: '2026-12-06', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'Apex Pneumatics India', narration: 'RTGS/APEXPNEU/GRN-0891-PRORATA', amount: 651360, matchedAmount: 651360, status: 'partial', linkedInvoiceIds: ['INV-007'], linkedPoIds: ['PO-006'], exceptionId: 'EXC-2026-0416', period: '2026-12' },
  { id: 'TXN-DEC-007', utr: 'HDFCBKCHG20261205', date: '2026-12-05', valueDate: '2026-12-05', bankAccount: 'HDFC CA ••4821', channel: 'BANK_FEE', supplierName: 'HDFC Bank Ltd.', narration: 'RTGS/NEFT BULK PROCESSING FEE + GST DEC', amount: 1180, matchedAmount: 0, status: 'unmatched', linkedInvoiceIds: [], linkedPoIds: [], exceptionId: 'EXC-2026-0414', period: '2026-12' },
  { id: 'TXN-DEC-008', utr: 'HDFCR520261204610093', date: '2026-12-04', valueDate: '2026-12-04', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'Kalyani Steel & Alloys', narration: 'RTGS/KALYANISTEEL/PO-2026-1102', amount: 944000, matchedAmount: 944000, status: 'matched', linkedInvoiceIds: ['INV-003'], linkedPoIds: ['PO-003'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-DEC-009', utr: 'ICICN520261203551822', date: '2026-12-03', valueDate: '2026-12-03', bankAccount: 'ICICI CA ••9014', channel: 'NEFT', supplierName: 'Navrang Logistics & Freight', narration: 'NEFT/NAVRANG/FREIGHT-W48', amount: 177000, matchedAmount: 177000, status: 'matched', linkedInvoiceIds: ['INV-010'], linkedPoIds: ['PO-008'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-DEC-010', utr: 'HDFCR520261202330914', date: '2026-12-02', valueDate: '2026-12-02', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'Vardhman Fasteners & Bolts', narration: 'RTGS/VARDHMAN/INV-VFB-6120', amount: 424800, matchedAmount: 424800, status: 'matched', linkedInvoiceIds: ['INV-011'], linkedPoIds: ['PO-009'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-DEC-011', utr: 'HDFCR520261201189440', date: '2026-12-01', valueDate: '2026-12-01', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'Precision CNC Tooling Works', narration: 'RTGS/PRECISIONCNC/INV-PCT-1182', amount: 684400, matchedAmount: 684400, status: 'matched', linkedInvoiceIds: ['INV-012'], linkedPoIds: ['PO-010'], exceptionId: null, period: '2026-12' },
  { id: 'TXN-NOV-012', utr: 'AXISN520261124661098', date: '2026-11-24', valueDate: '2026-11-24', bankAccount: 'HDFC CA ••4821', channel: 'NEFT', supplierName: 'Navrang Logistics & Freight', narration: 'NEFT/NAVRANG/INV-NLF-119 NET TDS', amount: 208800, matchedAmount: 212400, status: 'matched', linkedInvoiceIds: ['INV-014'], linkedPoIds: ['PO-012'], exceptionId: 'EXC-2026-0411', period: '2026-11' },
  { id: 'TXN-NOV-013', utr: 'HDFCR520261120554301', date: '2026-11-20', valueDate: '2026-11-20', bankAccount: 'HDFC CA ••4821', channel: 'RTGS', supplierName: 'TATA Steel Downstream Products', narration: 'RTGS/TATASTEEL/INV-TSD-8810', amount: 1156400, matchedAmount: 1156400, status: 'matched', linkedInvoiceIds: ['INV-015'], linkedPoIds: ['PO-013'], exceptionId: null, period: '2026-11' },
  { id: 'TXN-NOV-014', utr: 'ICICN520261118330129', date: '2026-11-18', valueDate: '2026-11-18', bankAccount: 'ICICI CA ••9014', channel: 'NEFT', supplierName: 'Bharat Precision Castings Pvt. Ltd.', narration: 'NEFT/BHARATCAST/INV-BPC-4309', amount: 460200, matchedAmount: 460200, status: 'matched', linkedInvoiceIds: ['INV-016'], linkedPoIds: ['PO-015'], exceptionId: null, period: '2026-11' },
];

const RECON_RUNS = [
  { id: 'REC-2026-1211', startedAt: '2026-12-11T09:11:50+05:30', completedAt: '2026-12-11T09:18:22+05:30', period: '2026-12', triggeredByUserId: null, triggeredBy: 'Scheduled Daily Pipeline (09:10 IST)', recordsProcessed: 35, matchedCount: 19, partialCount: 10, unmatchedCount: 3, duplicateCount: 3, totalVolumeInr: 6437320, matchedVolumeInr: 4035600, status: 'completed_with_exceptions' },
  { id: 'REC-2026-1208', startedAt: '2026-12-08T18:00:05+05:30', completedAt: '2026-12-08T18:04:41+05:30', period: '2026-12', triggeredByUserId: 'USR-FIN-MGR-01', triggeredBy: 'Ananya Deshmukh (Manual Trigger)', recordsProcessed: 24, matchedCount: 18, partialCount: 4, unmatchedCount: 2, duplicateCount: 0, totalVolumeInr: 4912400, matchedVolumeInr: 3682400, status: 'completed_with_exceptions' },
  { id: 'REC-2026-1130', startedAt: '2026-11-30T21:00:00+05:30', completedAt: '2026-11-30T21:03:54+05:30', period: '2026-11', triggeredByUserId: null, triggeredBy: 'Month-End Close Automation', recordsProcessed: 11, matchedCount: 9, partialCount: 0, unmatchedCount: 2, duplicateCount: 0, totalVolumeInr: 1825400, matchedVolumeInr: 1825400, status: 'completed_with_exceptions' },
];

const APPROVALS = [
  {
    id: 'APR-2026-0192',
    exceptionId: 'EXC-2026-0418',
    title: 'Post ₹9,000.00 TDS u/s 194C Ledger Adjustment — Bharat Precision Castings',
    pendingAction: 'Create Journal Voucher JV-TDS-194C-4412 (₹9,000.00) & Close INV-BPC-4412',
    actionType: 'TDS Ledger Adjustment',
    financialImpact: 9000,
    impactNote: 'Reclassifies ₹9,000.00 from AP Open Balance to TDS Payable (194C); ₹0.00 cash outflow.',
    supplierName: 'Bharat Precision Castings Pvt. Ltd.',
    supportingEvidence: [
      { label: 'Invoice', value: 'INV-BPC-4412 (₹5,31,000.00)' },
      { label: 'Bank UTR', value: 'HDFCN520261208114092 (₹5,22,000.00)' },
      { label: 'TDS Calc', value: '2.00% on ₹4,50,000.00 = ₹9,000.00' },
      { label: 'PO / GRN', value: 'PO-2026-1098 / GRN-2026-0907' },
    ],
    reason: 'Bank remittance deducted 2% Section 194C TDS per statutory rules, leaving ₹9,000.00 open in AP sub-ledger. Journal entry aligns ERP with Form 26Q.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-AGENT-RES',
    requestedByName: 'Resolution Agent',
    requestedAt: '2026-12-11T09:14:22+05:30',
    period: '2026-12',
    status: 'PENDING',
    verificationStatus: 'pending',
  },
  {
    id: 'APR-2026-0191',
    exceptionId: 'EXC-2026-0417',
    title: 'Quarantine & Block Duplicate Invoice INV-KSA-8841-R — Kalyani Steel',
    pendingAction: 'Block Payment Batch Entry & Quarantine INV-KSA-8841-R (₹3,84,680.00)',
    actionType: 'Duplicate Payment Block',
    financialImpact: 384680,
    impactNote: 'Prevents ₹3,84,680.00 duplicate cash payout scheduled in Dec 12 payment run.',
    supplierName: 'Kalyani Steel & Alloys',
    supportingEvidence: [
      { label: 'Duplicate Inv', value: 'INV-KSA-8841-R (₹3,84,680.00)' },
      { label: 'Original Paid', value: 'INV-KSA-8841 via ICICR520261207992104' },
      { label: 'Shared PO', value: 'PO-2026-1104 (Single GRN-2026-0903)' },
      { label: 'Agent Confidence', value: '98% Duplicate Match' },
    ],
    reason: 'Identical consignment already paid via ICICI RTGS on 07 Dec 2026. Approving permanently blocks double disbursement.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-AGENT-RES',
    requestedByName: 'Resolution Agent',
    requestedAt: '2026-12-11T09:15:10+05:30',
    period: '2026-12',
    status: 'PENDING',
    verificationStatus: 'pending',
  },
  {
    id: 'APR-2026-0190',
    exceptionId: 'EXC-2026-0416',
    title: 'Issue ₹56,640.00 Short-Supply Debit Note — Apex Pneumatics India',
    pendingAction: 'Issue GST Debit Note DN-2026-118 (₹56,640.00) for 40 Missing Units',
    actionType: 'Debit Note Issuance',
    financialImpact: 56640,
    impactNote: 'Recovers ₹48,000.00 base + ₹8,640.00 GST ITC reversal; reconciles INV-API-2094.',
    supplierName: 'Apex Pneumatics India',
    supportingEvidence: [
      { label: 'Invoice Billed', value: 'INV-API-2094 (500 units / ₹7,08,000.00)' },
      { label: 'GRN Received', value: 'GRN-2026-0891 (460 units accepted)' },
      { label: 'Bank Paid', value: 'SBINR520261206771203 (₹6,51,360.00)' },
      { label: 'Shortage', value: '40 units × ₹1,200 + 18% GST = ₹56,640.00' },
    ],
    reason: 'Warehouse accepted 460 units and Treasury paid pro-rata. Issuing formal Debit Note clears AP balance and protects GST compliance.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-AGENT-RES',
    requestedByName: 'Resolution Agent',
    requestedAt: '2026-12-11T09:16:04+05:30',
    period: '2026-12',
    status: 'PENDING',
    verificationStatus: 'pending',
  },
  {
    id: 'APR-2026-0189',
    exceptionId: 'EXC-2026-0415',
    title: 'Allocate Batch RTGS ₹8,42,500.00 Across Two Mehta Electricals Invoices',
    pendingAction: 'Split UTR HDFCR520261209883412 → INV-MES-301 & INV-MES-302',
    actionType: 'Multi-Invoice Allocation',
    financialImpact: 842500,
    impactNote: 'Clears ₹3,30,000.00 unallocated residual on UTR and reconciles PO-2026-1118 completely.',
    supplierName: 'Mehta Electricals & Switchgear',
    supportingEvidence: [
      { label: 'Bank UTR', value: 'HDFCR520261209883412 (₹8,42,500.00)' },
      { label: 'Invoice 1', value: 'INV-MES-301 (₹5,12,500.00)' },
      { label: 'Invoice 2', value: 'INV-MES-302 (₹3,30,000.00)' },
      { label: 'Net Variance', value: '₹0.00 across PO-2026-1118' },
    ],
    reason: 'Many-to-one UTR allocation above ₹25,000 threshold requires Finance Manager sign-off prior to ledger settlement.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-AGENT-RES',
    requestedByName: 'Resolution Agent',
    requestedAt: '2026-12-11T09:16:45+05:30',
    period: '2026-12',
    status: 'PENDING',
    verificationStatus: 'pending',
  },
  {
    id: 'APR-2026-0184',
    exceptionId: 'EXC-2026-0411',
    title: 'Post ₹3,600.00 TDS u/s 194C Adjustment — Navrang Logistics & Freight',
    pendingAction: 'Create JV-TDS-194C-119 (₹3,600.00) & Close INV-NLF-119',
    actionType: 'TDS Ledger Adjustment',
    financialImpact: 3600,
    impactNote: 'Cleared Nov 2026 AP variance; verified against Form 26Q & TallyPrime.',
    supplierName: 'Navrang Logistics & Freight',
    supportingEvidence: [
      { label: 'Invoice', value: 'INV-NLF-119 (₹2,12,400.00)' },
      { label: 'Bank UTR', value: 'AXISN520261124661098 (₹2,08,800.00)' },
      { label: 'TDS Calc', value: '2.00% on ₹1,80,000.00 = ₹3,600.00' },
    ],
    reason: 'Statutory 2% TDS deduction on interstate freight contractor.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-FIN-ANA-02',
    requestedByName: 'Vikram Mehta (FinOps Analyst)',
    requestedAt: '2026-11-26T11:10:00+05:30',
    period: '2026-11',
    status: 'VERIFIED',
    decidedByUserId: 'USR-FIN-MGR-01',
    decidedByName: 'Ananya Deshmukh (Finance Manager)',
    decidedAt: '2026-11-26T14:21:40+05:30',
    decisionNote: 'Verified against November TDS challan schedule; approved for posting.',
    executionOutcome: 'JV-TDS-194C-119 committed to TallyPrime; UTR & INV-NLF-119 marked Matched.',
    verificationStatus: 'verified',
  },
  {
    id: 'APR-2026-0181',
    exceptionId: 'EXC-2026-0409',
    title: 'Accept ₹7,000.00 Freight Surcharge Variance — Shree Ganesh Packaging',
    pendingAction: 'Override PO-2026-1042 Terms & Approve ₹7,000.00 Freight Variance',
    actionType: 'Vendor Rate Hold',
    financialImpact: 7000,
    impactNote: 'Rejected; vendor directed to issue revised ₹1,38,000.00 invoice.',
    supplierName: 'Shree Ganesh Packaging',
    supportingEvidence: [
      { label: 'Invoice', value: 'INV-SGP-510 (₹1,45,000.00)' },
      { label: 'PO Contract', value: 'PO-2026-1042 (₹1,38,000.00 FOR)' },
    ],
    reason: 'Requested exception override for ₹7,000.00 uncontracted transport charge.',
    requestingAgent: 'Resolution Agent',
    requestedByUserId: 'USR-FIN-ANA-02',
    requestedByName: 'Vikram Mehta (FinOps Analyst)',
    requestedAt: '2026-11-19T16:30:00+05:30',
    period: '2026-11',
    status: 'REJECTED',
    decidedByUserId: 'USR-FIN-MGR-01',
    decidedByName: 'Ananya Deshmukh (Finance Manager)',
    decidedAt: '2026-11-20T10:15:33+05:30',
    decisionNote: 'PO clearly states FOR-destination delivery. Reject surcharge and seek credit note.',
    rejectionReason: 'PO clearly states FOR-destination delivery. Reject surcharge and seek credit note.',
    executionOutcome: 'Override blocked; vendor notified to revise INV-SGP-510.',
    verificationStatus: 'verified',
  },
];

const AGENT_ACTIVITIES = [
  { id: 'ACT-901', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:11:50+05:30', agent: 'Orchestrator Agent', task: 'Initialized December Mid-Month Three-Way Reconciliation Pipeline', status: 'handoff', durationMs: 420, retries: 0, handoffTo: 'Data Ingestion Agent', entityRef: 'REC-2026-1211', errorMessage: null, toolCalls: [{ name: 'pipeline.acquire_lock', target: 'org:aarav_industrial / period:2026-12', result: 'Lock acquired (run REC-2026-1211)', status: 'ok' }, { name: 'policy.load_guardrails', target: 'tolerance=₹50, approval_limit=₹25,000', result: 'Loaded 6 matching rules + TDS 194C/194J matrix', status: 'ok' }] },
  { id: 'ACT-902', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:12:08+05:30', agent: 'Data Ingestion Agent', task: 'Synced HDFC/ICICI Bank Statements, TallyPrime AP & GRN Ledger', status: 'completed', durationMs: 2840, retries: 1, handoffTo: 'Reconciliation Agent', entityRef: '11 Bank Txns · 13 Invoices', errorMessage: null, toolCalls: [{ name: 'bank_feed.pull_mt940', target: 'HDFC CA ••4821', result: 'Fetched 9 debits (₹52,75,640.00)', status: 'ok' }, { name: 'bank_feed.pull_mt940', target: 'ICICI CA ••9014', result: 'Timeout on attempt 1; retry succeeded (2 debits)', status: 'retry' }, { name: 'erp_connector.sync_vouchers', target: 'TallyPrime + Zoho Books', result: '13 Supplier Invoices & 11 PO/GRN records normalized', status: 'ok' }] },
  { id: 'ACT-903', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:12:44+05:30', agent: 'Reconciliation Agent', task: 'Executed Deterministic + Fuzzy 3-Way Match & Duplicate Scan', status: 'handoff', durationMs: 1960, retries: 0, handoffTo: 'Investigation Agent', entityRef: '6 Exceptions Flagged', errorMessage: null, toolCalls: [{ name: 'recon_engine.match_exact', target: 'UTR ↔ Invoice ↔ PO', result: '6 exact 3-way matches (₹40,35,600.00)', status: 'ok' }, { name: 'dup_guard.scan_window', target: 'window=45d', result: 'Collision detected: INV-KSA-8841-R ↔ INV-KSA-8841', status: 'ok' }, { name: 'recon_engine.detect_variances', target: 'residual > ₹50', result: 'Flagged EXC-2026-0418..0413 for root-cause investigation', status: 'ok' }] },
  { id: 'ACT-904', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:14:15+05:30', agent: 'Investigation Agent', task: 'Completed Evidence Gathering for TDS, Duplicate, Short Supply & Split UTR', status: 'handoff', durationMs: 4120, retries: 0, handoffTo: 'Resolution Agent', entityRef: 'EXC-2026-0418..0413', errorMessage: 'GSTN GSTR-2B live lookup returned HTTP 429; fell back to local ERP PO amendment audit.', toolCalls: [{ name: 'tax_rules.compute_tds_194c', target: 'INV-BPC-4412', result: 'Confirmed ₹9,000.00 = 2.00% TDS on ₹4,50,000.00 base', status: 'ok' }, { name: 'erp_grn.compare_qty', target: 'PO-2026-1112 / GRN-2026-0891', result: 'Verified 460/500 units received (₹56,640.00 variance)', status: 'ok' }, { name: 'gstn_portal.verify_gstr2b', target: 'INV-SIL-774', result: 'Rate limit 429 from GSTN sandbox; fell back to cached PO amendment log', status: 'error' }] },
  { id: 'ACT-905', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:16:48+05:30', agent: 'Resolution Agent', task: 'Staged 4 Human Approval Requests with Journal & Debit Note Payloads', status: 'completed', durationMs: 1380, retries: 0, handoffTo: 'Reporting Agent', entityRef: 'APR-2026-0192..0189', errorMessage: null, toolCalls: [{ name: 'approvals.create_request', target: 'APR-2026-0192..0189', result: '4 approval items queued for Finance Manager review', status: 'ok' }] },
  { id: 'ACT-906', runId: 'REC-2026-1211', reconciliationRunId: 'REC-2026-1211', timestamp: '2026-12-11T09:18:22+05:30', agent: 'Reporting Agent', task: 'Published Run Summary, Exposure Metrics & Immutable Audit Checkpoints', status: 'completed', durationMs: 690, retries: 0, handoffTo: null, entityRef: 'REC-2026-1211', errorMessage: null, toolCalls: [{ name: 'metrics.aggregate_run', target: 'REC-2026-1211', result: 'Updated dashboard KPIs & exception distribution', status: 'ok' }, { name: 'audit_log.append_merkle', target: 'SHA-256 checkpoint', result: 'Sealed run snapshot #REC-2026-1211', status: 'ok' }] },
  { id: 'ACT-892', runId: 'REC-2026-1130', reconciliationRunId: 'REC-2026-1130', timestamp: '2026-11-26T14:22:09+05:30', agent: 'Resolution Agent', task: 'Executed Approved TDS Journal Voucher JV-TDS-194C-119', status: 'completed', durationMs: 910, retries: 0, handoffTo: 'Reporting Agent', entityRef: 'APR-2026-0184', errorMessage: null, toolCalls: [{ name: 'erp_gl.post_journal', target: 'JV-TDS-194C-119 (₹3,600.00)', result: 'Committed to TallyPrime & verified ₹0.00 AP residual', status: 'ok' }] },
];

const INITIAL_AUDIT = [
  { seq: 1, id: 'AUD-2026-1001', timestamp: '2026-11-20T10:15:33+05:30', actorUserId: 'USR-FIN-MGR-01', actor: 'Ananya Deshmukh (Finance Manager)', actorType: 'human', action: 'APPROVAL_REJECTED', entityType: 'Approval', entityId: 'APR-2026-0181', summary: 'Rejected ₹7,000.00 freight surcharge override on PO-2026-1042 (FOR-destination terms).', beforeState: 'status=PENDING', afterState: 'status=REJECTED' },
  { seq: 2, id: 'AUD-2026-1002', timestamp: '2026-11-26T14:21:40+05:30', actorUserId: 'USR-FIN-MGR-01', actor: 'Ananya Deshmukh (Finance Manager)', actorType: 'human', action: 'APPROVAL_GRANTED', entityType: 'Approval', entityId: 'APR-2026-0184', summary: 'Approved TDS 194C adjustment for Navrang Logistics & Freight (₹3,600.00).', beforeState: 'status=PENDING', afterState: 'status=APPROVED' },
  { seq: 3, id: 'AUD-2026-1003', timestamp: '2026-11-26T14:22:09+05:30', actorUserId: 'USR-AGENT-RES', actor: 'Resolution Agent', actorType: 'agent', action: 'RESOLUTION_VERIFIED', entityType: 'Exception', entityId: 'EXC-2026-0411', summary: 'Posted JV-TDS-194C-119 (₹3,600.00) and verified zero AP residual on INV-NLF-119.', beforeState: 'status=EXECUTING', afterState: 'status=VERIFIED' },
  { seq: 4, id: 'AUD-2026-1004', timestamp: '2026-12-11T09:14:22+05:30', actorUserId: 'USR-AGENT-RES', actor: 'Resolution Agent', actorType: 'agent', action: 'APPROVAL_REQUEST_CREATED', entityType: 'Approval', entityId: 'APR-2026-0192', summary: 'Staged ₹9,000.00 TDS u/s 194C journal adjustment for INV-BPC-4412.', beforeState: null, afterState: 'status=PENDING' },
  { seq: 5, id: 'AUD-2026-1005', timestamp: '2026-12-11T09:15:10+05:30', actorUserId: 'USR-AGENT-RES', actor: 'Resolution Agent', actorType: 'agent', action: 'DUPLICATE_HOLD_STAGED', entityType: 'Approval', entityId: 'APR-2026-0191', summary: 'Placed soft payment hold on duplicate invoice INV-KSA-8841-R (₹3,84,680.00).', beforeState: null, afterState: 'status=PENDING' },
  { seq: 6, id: 'AUD-2026-1006', timestamp: '2026-12-11T09:16:45+05:30', actorUserId: 'USR-AGENT-RES', actor: 'Resolution Agent', actorType: 'agent', action: 'APPROVAL_REQUEST_CREATED', entityType: 'Approval', entityId: 'APR-2026-0189', summary: 'Requested Finance Manager approval to split ₹8,42,500.00 UTR across INV-MES-301 & INV-MES-302.', beforeState: null, afterState: 'status=PENDING' },
  { seq: 7, id: 'AUD-2026-1007', timestamp: '2026-12-11T09:18:22+05:30', actorUserId: null, actor: 'Reporting Agent', actorType: 'agent', action: 'RECON_RUN_COMPLETED', entityType: 'ReconciliationRun', entityId: 'REC-2026-1211', summary: 'Completed scheduled reconciliation for Dec 2026: 19 matched, 6 active exceptions.', beforeState: null, afterState: 'status=completed_with_exceptions' },
];

export async function seedDatabase(prisma: PrismaClient) {
  await prisma.organisation.upsert({
    where: { id: DEFAULT_ORG_ID },
    update: {},
    create: {
      id: DEFAULT_ORG_ID,
      orgName: 'Aarav Industrial Supplies Pvt. Ltd.',
      gstin: '27AABCA4829L1Z5',
      pan: 'AABCA4829L',
      fyLabel: 'FY 2026–27 (Q3)',
      autoMatchToleranceInr: 50,
      tdsAutoReconcileEnabled: true,
      approvalThresholdInr: 25000,
      duplicateDetectionWindowDays: 45,
      trueForgePipelineEndpoint: 'https://api.trueforge.internal/v2/finops/reconcile',
      erpConnector: 'TallyPrime Server + Zoho Books API',
      bankFeedStatus: 'Connected',
      gstnSyncStatus: 'Connected',
    },
  });

  for (const user of SEED_USERS) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        email: user.email,
        role: user.role,
        title: user.title,
        avatarInitials: user.avatarInitials,
        canApprove: user.canApprove,
      },
      create: user,
    });
  }

  for (const run of RECON_RUNS) {
    await prisma.reconciliationRun.upsert({
      where: { id: run.id },
      update: {},
      create: {
        ...run,
        organisationId: DEFAULT_ORG_ID,
      },
    });
  }

  for (const po of PURCHASE_ORDERS) {
    await prisma.purchaseOrder.upsert({
      where: { id: po.id },
      update: {},
      create: {
        ...po,
        organisationId: DEFAULT_ORG_ID,
      },
    });
  }

  for (const exc of EXCEPTIONS) {
    await prisma.financialException.upsert({
      where: { id: exc.id },
      update: {},
      create: {
        id: exc.id,
        organisationId: DEFAULT_ORG_ID,
        reconciliationRunId: exc.reconciliationRunId,
        title: exc.title,
        category: exc.category,
        severity: exc.severity,
        status: exc.status,
        supplierName: exc.supplierName,
        invoiceId: exc.invoiceId,
        invoiceNumber: exc.invoiceNumber,
        poNumber: exc.poNumber,
        expectedAmount: exc.expectedAmount,
        actualAmount: exc.actualAmount,
        discrepancyAmount: exc.discrepancyAmount,
        detectedAt: exc.detectedAt,
        period: exc.period,
        evidenceJson: JSON.stringify(exc.evidence),
        suspectedRootCause: exc.suspectedRootCause,
        agentConfidence: exc.agentConfidence,
        confidenceExplanation: exc.confidenceExplanation,
        proposedResolution: exc.proposedResolution,
        proposedActionType: exc.proposedActionType,
        timelineJson: JSON.stringify(exc.timeline),
        verificationResult: exc.verificationResult ?? null,
      },
    });
  }

  for (const inv of INVOICES) {
    await prisma.supplierInvoice.upsert({
      where: { id: inv.id },
      update: {},
      create: {
        ...inv,
        organisationId: DEFAULT_ORG_ID,
      },
    });
  }

  for (const txn of BANK_TXNS) {
    await prisma.bankTransaction.upsert({
      where: { id: txn.id },
      update: {},
      create: {
        id: txn.id,
        organisationId: DEFAULT_ORG_ID,
        utr: txn.utr,
        date: txn.date,
        valueDate: txn.valueDate,
        bankAccount: txn.bankAccount,
        channel: txn.channel,
        supplierName: txn.supplierName,
        narration: txn.narration,
        amount: txn.amount,
        matchedAmount: txn.matchedAmount,
        status: txn.status,
        period: txn.period,
        exceptionId: txn.exceptionId,
      },
    });

    for (const invId of txn.linkedInvoiceIds) {
      await prisma.transactionInvoiceLink.upsert({
        where: {
          bankTransactionId_supplierInvoiceId: {
            bankTransactionId: txn.id,
            supplierInvoiceId: invId,
          },
        },
        update: {},
        create: {
          bankTransactionId: txn.id,
          supplierInvoiceId: invId,
          allocatedAmount: txn.linkedInvoiceIds.length === 1 ? txn.matchedAmount : 0,
        },
      });
    }

    for (const poId of txn.linkedPoIds) {
      await prisma.transactionPurchaseOrderLink.upsert({
        where: {
          bankTransactionId_purchaseOrderId: {
            bankTransactionId: txn.id,
            purchaseOrderId: poId,
          },
        },
        update: {},
        create: {
          bankTransactionId: txn.id,
          purchaseOrderId: poId,
        },
      });
    }
  }

  for (const apr of APPROVALS) {
    await prisma.approvalRequest.upsert({
      where: { id: apr.id },
      update: {},
      create: {
        id: apr.id,
        organisationId: DEFAULT_ORG_ID,
        exceptionId: apr.exceptionId,
        title: apr.title,
        pendingAction: apr.pendingAction,
        actionType: apr.actionType,
        financialImpact: apr.financialImpact,
        impactNote: apr.impactNote,
        supplierName: apr.supplierName,
        supportingEvidenceJson: JSON.stringify(apr.supportingEvidence),
        reason: apr.reason,
        requestingAgent: apr.requestingAgent,
        requestedByUserId: apr.requestedByUserId,
        requestedByName: apr.requestedByName,
        requestedAt: apr.requestedAt,
        period: apr.period,
        status: apr.status,
        decidedByUserId: apr.decidedByUserId ?? null,
        decidedByName: apr.decidedByName ?? null,
        decidedAt: apr.decidedAt ?? null,
        decisionNote: apr.decisionNote ?? null,
        rejectionReason: apr.rejectionReason ?? null,
        executionOutcome: apr.executionOutcome ?? null,
        verificationStatus: apr.verificationStatus ?? 'pending',
      },
    });
  }

  // Historical ResolutionRecord for APR-2026-0184
  await prisma.resolutionRecord.upsert({
    where: { id: 'RES-2026-0184' },
    update: {},
    create: {
      id: 'RES-2026-0184',
      organisationId: DEFAULT_ORG_ID,
      approvalRequestId: 'APR-2026-0184',
      exceptionId: 'EXC-2026-0411',
      actionType: 'TDS Ledger Adjustment',
      status: 'VERIFIED',
      executedByUserId: 'USR-FIN-MGR-01',
      executedByAgent: 'Resolution Agent',
      ledgerPayloadJson: JSON.stringify({
        journalVoucher: 'JV-TDS-194C-119',
        debitAccount: 'Navrang Logistics & Freight AP',
        creditAccount: 'TDS Payable u/s 194C',
        amountInr: 3600,
      }),
      outcomeSummary: 'JV-TDS-194C-119 committed to TallyPrime; UTR & INV-NLF-119 marked Matched.',
      verificationNotes: 'Verified zero residual balance and Form 26Q alignment.',
      executedAt: '2026-11-26T14:22:09+05:30',
      verifiedAt: '2026-11-26T14:22:10+05:30',
    },
  });

  for (const act of AGENT_ACTIVITIES) {
    await prisma.agentActivityEvent.upsert({
      where: { id: act.id },
      update: {},
      create: {
        id: act.id,
        organisationId: DEFAULT_ORG_ID,
        runId: act.runId,
        reconciliationRunId: act.reconciliationRunId,
        timestamp: act.timestamp,
        agent: act.agent,
        task: act.task,
        status: act.status,
        durationMs: act.durationMs,
        toolCallsJson: JSON.stringify(act.toolCalls),
        retries: act.retries,
        handoffTo: act.handoffTo,
        errorMessage: act.errorMessage,
        entityRef: act.entityRef,
      },
    });
  }

  let prevHash = '0x000000...000000';
  for (const entry of INITIAL_AUDIT) {
    const verificationHash = computeSha256Chain(
      `${entry.id}|${entry.seq}|${entry.timestamp}|${entry.actor}|${entry.action}|${entry.entityType}|${entry.entityId}|${entry.afterState ?? ''}`,
      prevHash
    );
    await prisma.auditLogEntry.upsert({
      where: { id: entry.id },
      update: {},
      create: {
        id: entry.id,
        organisationId: DEFAULT_ORG_ID,
        seq: entry.seq,
        timestamp: entry.timestamp,
        actorUserId: entry.actorUserId,
        actor: entry.actor,
        actorType: entry.actorType,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        summary: entry.summary,
        beforeState: entry.beforeState,
        afterState: entry.afterState,
        verificationHash,
        previousHash: prevHash,
      },
    });
    prevHash = verificationHash;
  }
}

// Run when invoked directly via `tsx prisma/seed.ts`
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'));

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedDatabase(prisma)
    .then(async () => {
      console.log('Seed completed idempotently.');
      await prisma.$disconnect();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
