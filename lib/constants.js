/** Domain constants shared by server and client code. */
export const PURITY_FACTORS = Object.freeze({
  '24K': 0.999,
  '22K': 0.916,
  '18K': 0.75,
  '14K': 0.585,
});

export const PURITIES = Object.freeze(['24K', '22K', '18K', '14K']);

export const CATEGORIES = Object.freeze([
  'Ring',
  'Chain',
  'Necklace',
  'Bangle',
  'Bracelet',
  'Earring',
  'Pendant',
  'Mangalsutra',
  'Coin',
  'Other',
]);

export const MAKING_TYPES = Object.freeze(['per_gram', 'percent', 'fixed']);

/** HSN codes: 7113 = articles of jewellery, 7108 = gold (unwrought / bars). */
export const HSN = Object.freeze({ ornament: '7113', bullion: '7108' });

/** GST on karigar (job-work) labour. */
export const LABOUR_GST_RATE = 5;

export const INDIAN_STATES = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
]);
