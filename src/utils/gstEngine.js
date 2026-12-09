import { round2 } from './formatters';

export const SELLER_PROFILE = {
  companyName: 'LedgerPulse Technologies Pvt. Ltd.',
  legalName: 'LedgerPulse Technologies Private Limited',
  gstin: '27AABCU9603R1ZM',
  pan: 'AABCU9603R',
  stateCode: '27',
  stateName: 'Maharashtra',
  address: 'Level 14, One BKC, Bandra Kurla Complex, Mumbai, Maharashtra 400051',
  email: 'billing@ledgerpulse.in',
  phone: '+91 22 6814 9200',
  bankName: 'HDFC Bank Ltd.',
  accountNumber: '50200048192014',
  ifsc: 'HDFC0000060',
  upiId: 'ledgerpulse.pay@hdfcbank',
};

export const INDIAN_STATES = {
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '19': 'West Bengal',
  '24': 'Gujarat',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '36': 'Telangana',
};

export const GST_RATES = [0, 5, 12, 18, 28];

export function computeLineItem(item) {
  const qty = Math.max(0, Number(item.qty) || 0);
  const rate = Math.max(0, Number(item.rate) || 0);
  const discount = Math.min(100, Math.max(0, Number(item.discount) || 0));
  const gstRate = Math.max(0, Number(item.gstRate) || 0);

  const gross = round2(qty * rate);
  const discountAmount = round2(gross * (discount / 100));
  const taxableValue = round2(gross - discountAmount);
  const taxAmount = round2(taxableValue * (gstRate / 100));
  const lineTotal = round2(taxableValue + taxAmount);

  return {
    ...item,
    qty,
    rate,
    discount,
    gstRate,
    gross,
    discountAmount,
    taxableValue,
    taxAmount,
    lineTotal,
  };
}

export function calculateInvoiceTotals(
  lineItems = [],
  clientStateCode = '27',
  sellerStateCode = SELLER_PROFILE.stateCode
) {
  const computedLines = lineItems.map(computeLineItem);
  const grossTotal = round2(computedLines.reduce((acc, l) => acc + l.gross, 0));
  const totalDiscount = round2(computedLines.reduce((acc, l) => acc + l.discountAmount, 0));
  const subtotal = round2(computedLines.reduce((acc, l) => acc + l.taxableValue, 0));
  const taxAmount = round2(computedLines.reduce((acc, l) => acc + l.taxAmount, 0));
  const grandTotal = round2(subtotal + taxAmount);

  const isIntraState = String(clientStateCode) === String(sellerStateCode);
  const taxType = isIntraState ? 'CGST_SGST' : 'IGST';

  const cgstAmount = isIntraState ? round2(taxAmount / 2) : 0;
  const sgstAmount = isIntraState ? round2(taxAmount - cgstAmount) : 0;
  const igstAmount = isIntraState ? 0 : taxAmount;

  return {
    computedLines,
    grossTotal,
    totalDiscount,
    subtotal,
    taxAmount,
    grandTotal,
    taxType,
    isIntraState,
    cgstAmount,
    sgstAmount,
    igstAmount,
  };
}

export function getTaxSplitForInvoice(invoice) {
  const taxAmount = Number(invoice.taxAmount) || 0;
  if (invoice.taxType === 'CGST_SGST') {
    const cgst = round2(taxAmount / 2);
    const sgst = round2(taxAmount - cgst);
    return { cgst, sgst, igst: 0 };
  }
  return { cgst: 0, sgst: 0, igst: round2(taxAmount) };
}
