# API integration test results

Run: 2026-12-11T17:18:17.547Z against database `swarnatrack_test`

| # | Test | Result | Time (ms) |
|---|------|--------|-----------|
| 1 | Auth: API without a session cookie → 401 | ✅ PASS | 11 |
| 2 | Auth: page without session redirects to /login | ✅ PASS | 2 |
| 3 | Auth: forged / unsigned JWT is rejected (signature verified) | ✅ PASS | 10 |
| 4 | Auth: register two shops, login, bad password → 401 | ✅ PASS | 1253 |
| 5 | Setup: rates, customers, ornaments, bullion lot (Zod validated) | ✅ PASS | 188 |
| 6 | Multi-tenant: shop B gets 404 for every shop-A record | ✅ PASS | 62 |
| 7 | Memo: items go on_memo; double-booking and selling to others refused | ✅ PASS | 34 |
| 8 | Memo: return a line → in_stock; convert a line → sale, memo converted | ✅ PASS | 43 |
| 9 | Bullion: partial sale by gram updates remaining_wt | ✅ PASS | 14 |
| 10 | Oversell refused → 409 and ZERO rows left behind | ✅ PASS | 22 |
| 11 | Invoice numbering: per mode + FY, gap-free, SJ/C/<seq>/2026-27 | ✅ PASS | 20 |
| 12 | Invoice numbering: 5 simultaneous sales get distinct consecutive numbers | ✅ PASS | 31 |
| 13 | Invoice numbering: duplicate (user, mode, FY, seq) refused by unique index | ✅ PASS | 2 |
| 14 | FY rollover: 31 Mar → 2026-27, 1 Apr → SJ/C/1/2027-28 | ✅ PASS | 15 |
| 15 | GST: CGST+SGST intra-state, IGST inter-state, old gold after GST, rupee round-off | ✅ PASS | 33 |
| 16 | Sale payments: instalments partial → paid, overpayment refused | ✅ PASS | 23 |
| 17 | Supplier payments: partial → paid, overpayment refused | ✅ PASS | 29 |
| 18 | Karigar: issue from lot, receive ornaments, balance = issued − received − wastage | ✅ PASS | 54 |
| 19 | Girvi: LTV limit, daily interest, interest-first allocation, release | ✅ PASS | 55 |
| 20 | Dashboard + Excel reports respond for the shop | ✅ PASS | 213 |

**20/20 passed**
