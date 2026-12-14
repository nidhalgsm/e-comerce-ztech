import { Router } from 'express';
import { requireAuth } from '../lib/auth.js';
import { allow } from '../lib/admin.js';
import { adminOrders } from './admin-orders.js';
import { adminCatalog } from './admin-catalog.js';
import { adminSite } from './admin-site.js';

/** Back-office : /api/admin/... — employés et gérant ; catalogue et site : gérant seulement. */
export const admin = Router();
admin.use(requireAuth('employe', 'gerant'));
admin.use(adminOrders);
admin.use(allow('gerant'), adminCatalog);
admin.use(allow('gerant'), adminSite);
