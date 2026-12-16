import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { allow } from '../lib/admin.js';
import { adminOrders } from './admin-orders.js';
import { adminCatalog } from './admin-catalog.js';
import { adminSite } from './admin-site.js';
import { adminImport } from './admin-import.js';
import { adminExtras } from './admin-extras.js';

/** Back-office : /api/admin/... — employés et gérant ; catalogue et site : gérant seulement. */
export const admin = Router();
admin.use(requireAuth('employe', 'gerant'));
admin.use(adminOrders);
admin.use(adminExtras);
// L’import passe avant le catalogue : « /products/import/… » ne doit pas être pris pour « /products/:id »
admin.use(allow('gerant'), adminImport);
admin.use(allow('gerant'), adminCatalog);
admin.use(allow('gerant'), adminSite);
