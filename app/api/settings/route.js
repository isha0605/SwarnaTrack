import { route } from '@/lib/api';
import { shopConfig, gstRate, maxLtvPercent } from '@/lib/config';

export const GET = route(async () => ({ shop: shopConfig(), gstRate: gstRate(), maxLtvPercent: maxLtvPercent() }));
