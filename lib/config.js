/** Shop / business settings read from the environment (server only). */
export function shopConfig() {
  const e = process.env;
  return {
    name: e.SHOP_NAME || 'SwarnaTrack Jewellers',
    gstin: e.SHOP_GSTIN || '',
    state: e.SHOP_STATE || 'Maharashtra',
    stateCode: e.SHOP_STATE_CODE || '',
    address: e.SHOP_ADDRESS || '',
    phone: e.SHOP_PHONE || '',
    email: e.SHOP_EMAIL || '',
    bisLicence: e.SHOP_BIS_LICENCE || '',
    bank: { name: e.SHOP_BANK_NAME || '', account: e.SHOP_BANK_ACCOUNT || '', ifsc: e.SHOP_BANK_IFSC || '' },
  };
}

export function gstRate() {
  const v = Number(process.env.GST_RATE ?? 3);
  return Number.isFinite(v) && v >= 0 ? v : 3;
}

export function maxLtvPercent() {
  const v = Number(process.env.MAX_LTV_PERCENT ?? 75);
  return Number.isFinite(v) && v > 0 && v <= 100 ? v : 75;
}
