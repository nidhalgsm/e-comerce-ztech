import PDFDocument from 'pdfkit';
import { db } from './supabase.js';
import { HttpError, fromDb } from './http.js';

/** Paramètres « invoice » (Back-office › Paramètres › Facture). */
export interface InvoiceSettings {
  legal_name?: string;
  tax_id?: string; // matricule fiscal
  rc?: string; // registre de commerce
  address?: string;
  phone?: string;
  email?: string;
  vat_rate?: number; // en %, prix du site TTC
  stamp_duty?: number; // droit de timbre en DT, ajouté au total de la facture
  footer?: string;
}

const STATUSES_WITH_INVOICE = ['confirmee', 'en_preparation', 'en_livraison', 'livree'];

const money = (n: number) =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).replace(/\u202f|\u00a0/g, ' ')} DT`;
const clean = (v?: string | null) => (v && !v.startsWith('[') ? v : '');
/** Polices PDF standard : pas d’emoji ni de caractères hors Latin-1. */
const latin = (s: string) =>
  s
    .replace(/[’‘]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[›·•]/g, '-')
    .replace(/[^\x20-\x7e\u00a0-\u00ff\n]/g, '');

export interface OrderRow {
  id: string;
  number: string;
  status: string;
  created_at: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  delivery_mode: 'domicile' | 'magasin';
  city: string | null;
  address: string | null;
  postal_code: string | null;
  subtotal: number;
  shipping_fee: number;
  discount: number;
  total: number;
  governorate: { name: string } | null;
  items: {
    product_name: string;
    variant_label: string | null;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
}

/**
 * Facture PDF d’une commande. Les prix du site sont TTC : le HT et la TVA sont déduits du taux réglé.
 * `staff` = édition depuis le back-office (possible à tout statut sauf annulée/retournée).
 */
export async function buildInvoice(
  orderId: string,
  opts: { staff?: boolean } = {},
): Promise<{ pdf: Buffer; number: string }> {
  const { data: o, error } = await db
    .from('orders')
    .select(
      `id, number, status, created_at, first_name, last_name, phone, email, delivery_mode, city, address, postal_code,
       subtotal, shipping_fee, discount, total, governorate:governorates(name),
       items:order_items(product_name, variant_label, unit_price, quantity, line_total)`,
    )
    .eq('id', orderId)
    .maybeSingle();
  if (error) fromDb(error);
  if (!o) throw new HttpError(404, 'Commande introuvable');
  const order = o as unknown as OrderRow;
  if (['annulee', 'retournee'].includes(order.status))
    throw new HttpError(400, 'Pas de facture pour une commande annulée ou retournée');
  if (!opts.staff && !STATUSES_WITH_INVOICE.includes(order.status))
    throw new HttpError(400, 'La facture est disponible dès que la commande est confirmée');

  const { data: number, error: e2 } = await db.rpc('ensure_invoice_number', { p_order_id: orderId });
  if (e2) fromDb(e2);

  const { data: rows } = await db.from('settings').select('key, value').in('key', ['invoice', 'store']);
  const byKey = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value])) as {
    invoice?: InvoiceSettings;
    store?: { name?: string; address?: string; phone?: string; email?: string };
  };
  return {
    pdf: await renderInvoice(order, number as string, byKey.invoice ?? {}, byKey.store ?? {}),
    number: number as string,
  };
}

/** Mise en page du PDF (séparée de la lecture en base pour pouvoir la tester). */
export async function renderInvoice(
  order: OrderRow,
  number: string,
  inv: InvoiceSettings,
  store: { name?: string; address?: string; phone?: string; email?: string },
): Promise<Buffer> {
  const vat = Number(inv.vat_rate ?? 19);
  const stamp = Number(inv.stamp_duty ?? 0);

  const doc = new PDFDocument({
    size: 'A4',
    margin: 48,
    info: { Title: `Facture ${number}`, Author: 'Z.TECH' },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const W = doc.page.width - 96;
  const ink = '#2f2f2f';
  const brand = '#c2410c';
  const muted = '#71717a';

  // En-tête
  doc
    .fillColor(ink)
    .font('Helvetica-Bold')
    .fontSize(22)
    .text(latin(clean(inv.legal_name) || clean(store.name) || 'Z.TECH'), 48, 48);
  doc.font('Helvetica').fontSize(9).fillColor(muted);
  const seller = [
    clean(inv.address) || clean(store.address),
    [clean(inv.phone) || clean(store.phone), clean(inv.email) || clean(store.email)]
      .filter(Boolean)
      .join(' - '),
    clean(inv.tax_id) && `Matricule fiscal : ${inv.tax_id}`,
    clean(inv.rc) && `RC : ${inv.rc}`,
  ].filter(Boolean) as string[];
  doc.text(latin(seller.join('\n')), 48, 76, { width: W / 2 });

  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor(brand)
    .text('FACTURE', 48, 48, { width: W, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(ink);
  const date = new Date(order.created_at).toLocaleDateString('fr-FR');
  doc.text(
    `N° ${number}\nDate : ${new Date().toLocaleDateString('fr-FR')}\nCommande ${order.number} du ${date}`,
    48,
    74,
    {
      width: W,
      align: 'right',
    },
  );

  // Client
  let y = Math.max(doc.y, 140) + 18;
  doc.roundedRect(48, y, W, 70, 8).fillAndStroke('#f4f4f5', '#e4e4e7');
  doc
    .fillColor(muted)
    .fontSize(8)
    .font('Helvetica-Bold')
    .text('FACTURÉ À', 62, y + 10);
  doc.fillColor(ink).font('Helvetica').fontSize(10);
  const addr =
    order.delivery_mode === 'magasin'
      ? 'Retrait en magasin'
      : [order.address, [order.postal_code, order.city].filter(Boolean).join(' '), order.governorate?.name]
          .filter(Boolean)
          .join(', ');
  doc.text(
    latin(
      `${order.first_name} ${order.last_name}\n${order.phone}${order.email ? ` - ${order.email}` : ''}\n${addr}`,
    ),
    62,
    y + 24,
    { width: W - 28 },
  );
  y += 88;

  // Tableau des articles
  const cols = [
    { label: 'Article', x: 48, w: W - 250, align: 'left' as const },
    { label: 'Qté', x: 48 + W - 250, w: 40, align: 'right' as const },
    { label: 'Prix unitaire TTC', x: 48 + W - 210, w: 100, align: 'right' as const },
    { label: 'Total TTC', x: 48 + W - 110, w: 110, align: 'right' as const },
  ];
  doc.rect(48, y, W, 24).fill(ink);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9);
  for (const c of cols) doc.text(c.label, c.x + 6, y + 8, { width: c.w - 12, align: c.align });
  y += 24;
  doc.font('Helvetica').fontSize(9.5).fillColor(ink);
  for (const it of order.items ?? []) {
    const name = latin(`${it.product_name}${it.variant_label ? `\n${it.variant_label}` : ''}`);
    const h = Math.max(doc.heightOfString(name, { width: cols[0]!.w - 12 }), 12) + 14;
    if (y + h > doc.page.height - 200) {
      doc.addPage();
      y = 48;
    }
    doc.text(name, cols[0]!.x + 6, y + 7, { width: cols[0]!.w - 12 });
    doc.text(String(it.quantity), cols[1]!.x + 6, y + 7, { width: cols[1]!.w - 12, align: 'right' });
    doc.text(money(Number(it.unit_price)), cols[2]!.x + 6, y + 7, { width: cols[2]!.w - 12, align: 'right' });
    doc.text(money(Number(it.line_total)), cols[3]!.x + 6, y + 7, { width: cols[3]!.w - 12, align: 'right' });
    y += h;
    doc
      .moveTo(48, y)
      .lineTo(48 + W, y)
      .strokeColor('#e4e4e7')
      .stroke();
  }

  // Totaux (prix TTC → HT et TVA)
  const ttc = Number(order.total);
  const ht = vat > 0 ? ttc / (1 + vat / 100) : ttc;
  const lines: [string, string, boolean?][] = [
    ['Sous-total TTC', money(Number(order.subtotal))],
    ...(Number(order.shipping_fee) > 0
      ? [['Livraison', money(Number(order.shipping_fee))] as [string, string]]
      : []),
    ...(Number(order.discount) > 0
      ? [['Remise', `- ${money(Number(order.discount))}`] as [string, string]]
      : []),
    ['Total HT', money(ht)],
    [`TVA ${vat.toLocaleString('fr-FR')} %`, money(ttc - ht)],
    ['Total TTC', money(ttc)],
    ...(stamp > 0 ? [['Droit de timbre', money(stamp)] as [string, string]] : []),
    ['Net à payer', money(ttc + stamp), true],
  ];
  y += 14;
  for (const [k, v, strong] of lines) {
    doc
      .font(strong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(strong ? 12 : 10)
      .fillColor(strong ? brand : ink);
    doc.text(k, 48 + W - 260, y, { width: 140, align: 'right' });
    doc.text(v, 48 + W - 110, y, { width: 110, align: 'right' });
    y += strong ? 20 : 16;
  }

  doc.font('Helvetica').fontSize(9).fillColor(muted);
  doc.text('Paiement à la livraison.', 48, y + 14, { width: W });
  if (clean(inv.footer)) doc.text(latin(inv.footer!), 48, doc.y + 4, { width: W });
  doc.end();
  return done;
}
