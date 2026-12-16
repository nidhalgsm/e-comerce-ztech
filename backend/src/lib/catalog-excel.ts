import ExcelJS from 'exceljs';
import { slugify } from './admin.js';

/**
 * Format du fichier Excel du catalogue : une ligne par variante.
 * Les lignes qui ont le même « Nom du produit » forment un seul produit avec plusieurs variantes
 * (couleur / stockage / RAM) ; les colonnes « produit » sont lues sur la première ligne du groupe.
 */
export const COLUMNS = [
  {
    key: 'name',
    header: 'Nom du produit *',
    width: 34,
    note: 'Obligatoire. Même nom sur plusieurs lignes = un produit avec plusieurs variantes.',
  },
  {
    key: 'brand',
    header: 'Marque',
    width: 16,
    note: 'Choisir dans la liste. Une marque inconnue est créée automatiquement.',
  },
  {
    key: 'category',
    header: 'Catégorie *',
    width: 22,
    note: 'Obligatoire. Choisir dans la liste (onglet Listes).',
  },
  { key: 'price', header: 'Prix (DT) *', width: 12, note: 'Obligatoire. Exemple : 1299 ou 1299,500' },
  {
    key: 'compareAt',
    header: 'Ancien prix (DT)',
    width: 14,
    note: 'Facultatif : prix barré, plus élevé que le prix.',
  },
  { key: 'stock', header: 'Stock', width: 9, note: 'Nombre de pièces disponibles (0 si vide).' },
  { key: 'color', header: 'Couleur', width: 14, note: 'Exemple : Noir, Bleu nuit…' },
  {
    key: 'colorHex',
    header: 'Code couleur',
    width: 13,
    note: 'Facultatif, format #RRGGBB (ex. #1F1F1F) pour la pastille.',
  },
  { key: 'storage', header: 'Stockage (Go)', width: 13, note: 'Nombre seulement : 128, 256… (1 To = 1024)' },
  { key: 'ram', header: 'RAM (Go)', width: 10, note: 'Nombre seulement : 8, 12…' },
  { key: 'sku', header: 'Référence (SKU)', width: 18, note: 'Facultatif, unique par variante.' },
  {
    key: 'short',
    header: 'Résumé',
    width: 40,
    note: 'Une phrase sous le nom du produit (300 caractères max.).',
  },
  {
    key: 'description',
    header: 'Description',
    width: 50,
    note: 'Texte de la fiche. Ligne vide = nouveau paragraphe ; « - » = liste.',
  },
  {
    key: 'specs',
    header: 'Caractéristiques',
    width: 50,
    note: 'Format « Nom: valeur », séparées par | ou un retour à la ligne. Ex. Écran: 6,7" AMOLED | Batterie: 5000 mAh',
  },
  {
    key: 'images',
    header: 'Photos (liens)',
    width: 50,
    note: 'Liens https des photos, séparés par | ou un retour à la ligne. La 1re est la photo principale.',
  },
  { key: 'has5g', header: '5G', width: 7, note: 'oui / non' },
  { key: 'isNew', header: 'Nouveau', width: 10, note: 'oui / non : badge « Nouveau »' },
  { key: 'featured', header: 'Mis en avant', width: 12, note: 'oui / non : affiché sur l’accueil' },
  { key: 'status', header: 'Statut', width: 13, note: 'En ligne / En arrivage / Masqué (En ligne si vide)' },
  { key: 'warranty', header: 'Garantie', width: 12, note: 'Ex. 1 an' },
  {
    key: 'compatible',
    header: 'Compatible avec',
    width: 30,
    note: 'Accessoires : modèles de téléphones séparés par | (ex. Galaxy A56 | Galaxy A36). L’accessoire s’affiche sur leur fiche.',
  },
] as const;

type Key = (typeof COLUMNS)[number]['key'];
const STATUS = {
  'en ligne': 'active',
  'en arrivage': 'arriving',
  masque: 'hidden',
  masqué: 'hidden',
} as const;
const STATUS_LABELS = ['En ligne', 'En arrivage', 'Masqué'];
const YES_NO = ['oui', 'non'];

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
  parent_name: string | null;
}
export interface BrandRef {
  id: string;
  name: string;
  slug: string;
}

/** Libellé lisible et unique d’une catégorie dans le fichier : « Smartphones › Samsung Galaxy ». */
export const categoryLabel = (c: CategoryRef) => (c.parent_name ? `${c.parent_name} › ${c.name}` : c.name);

// ---------- Modèle vide ----------

export async function buildTemplate(categories: CategoryRef[], brands: BrandRef[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Z.TECH';
  wb.created = new Date();

  const ws = wb.addWorksheet('Produits', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  const head = ws.getRow(1);
  head.height = 30;
  head.eachCell((cell, i) => {
    const col = COLUMNS[i - 1]!;
    const required = col.header.endsWith('*');
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: required ? 'FFC2410C' : 'FF2F2F2F' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.note = col.note;
  });
  ws.autoFilter = { from: 'A1', to: { row: 1, column: COLUMNS.length } };

  // Listes déroulantes (lignes 2 à 2000)
  const lists = wb.addWorksheet('Listes');
  lists.getColumn(1).width = 40;
  lists.getColumn(2).width = 20;
  lists.getColumn(3).width = 14;
  lists.getRow(1).values = ['Catégories', 'Marques', 'Statuts'];
  lists.getRow(1).font = { bold: true };
  const catLabels = categories.map(categoryLabel).sort((a, b) => a.localeCompare(b, 'fr'));
  catLabels.forEach((v, i) => (lists.getCell(i + 2, 1).value = v));
  brands.forEach((b, i) => (lists.getCell(i + 2, 2).value = b.name));
  STATUS_LABELS.forEach((v, i) => (lists.getCell(i + 2, 3).value = v));

  const colLetter = (key: Key) => String.fromCharCode(65 + COLUMNS.findIndex((c) => c.key === key));
  const listRule = (key: Key, formula: string, strict: boolean) => {
    for (let r = 2; r <= 2000; r++) {
      ws.getCell(`${colLetter(key)}${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [formula],
        showErrorMessage: strict,
        errorStyle: strict ? 'stop' : 'warning',
        error: strict ? 'Choisissez une valeur de la liste' : 'Valeur hors liste : elle sera créée',
      };
    }
  };
  listRule('category', `Listes!$A$2:$A$${catLabels.length + 1}`, true);
  listRule('brand', `Listes!$B$2:$B$${Math.max(brands.length, 1) + 1}`, false);
  listRule('status', `Listes!$C$2:$C$4`, true);
  for (const k of ['has5g', 'isNew', 'featured'] as const) listRule(k, `"${YES_NO.join(',')}"`, true);
  for (const k of ['price', 'compareAt', 'stock', 'storage', 'ram'] as const) {
    for (let r = 2; r <= 2000; r++)
      ws.getCell(`${colLetter(k)}${r}`).numFmt = k === 'price' || k === 'compareAt' ? '#,##0.000' : '0';
  }

  // Exemple (onglet séparé : il n’est jamais importé)
  const ex = wb.addWorksheet('Exemple');
  ex.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  ex.getRow(1).font = { bold: true };
  const phone = categories.find((c) => /smartphone/i.test(c.name) && c.parent_name) ?? categories[0];
  const sample = {
    brand: 'Samsung',
    category: phone ? categoryLabel(phone) : '',
    short: 'Écran AMOLED 120 Hz, 5G, batterie 5000 mAh.',
    description:
      'Un smartphone équilibré pour la photo et le quotidien.\n\n- Écran 6,7" fluide\n- Charge rapide 45 W',
    specs: 'Écran: 6,7" Super AMOLED 120 Hz | Batterie: 5000 mAh | Appareil photo: 50 Mpx',
    images: 'https://exemple.com/galaxy-a56-noir.jpg | https://exemple.com/galaxy-a56-dos.jpg',
    has5g: 'oui',
    isNew: 'oui',
    featured: 'non',
    status: 'En ligne',
    warranty: '1 an',
  };
  ex.addRow({
    ...sample,
    name: 'Galaxy A56 5G',
    price: 1299,
    compareAt: 1399,
    stock: 5,
    color: 'Noir',
    colorHex: '#1F1F1F',
    storage: 128,
    ram: 8,
    sku: 'A56-8-128-NR',
  });
  ex.addRow({
    name: 'Galaxy A56 5G',
    price: 1449,
    stock: 3,
    color: 'Noir',
    colorHex: '#1F1F1F',
    storage: 256,
    ram: 8,
    sku: 'A56-8-256-NR',
  });
  ex.addRow({
    name: 'Galaxy A56 5G',
    price: 1299,
    stock: 2,
    color: 'Gris',
    colorHex: '#8A8D91',
    storage: 128,
    ram: 8,
    sku: 'A56-8-128-GR',
  });

  const help = wb.addWorksheet('Aide');
  help.getColumn(1).width = 110;
  [
    'Comment remplir ce fichier',
    '',
    '1. Remplissez l’onglet « Produits » : une ligne par variante (couleur, stockage, RAM).',
    '2. Pour un produit avec plusieurs variantes, répétez le même « Nom du produit » sur chaque ligne.',
    '   Les colonnes Marque, Catégorie, Résumé, Description, Caractéristiques, Photos, 5G, Nouveau, Mis en avant, Statut et Garantie',
    '   sont lues sur la PREMIÈRE ligne du produit : inutile de les répéter.',
    '3. Colonnes orange = obligatoires (Nom, Catégorie, Prix).',
    '4. Photos : collez les liens (https://…) séparés par « | ». Le back-office peut ensuite les copier chez vous et les compresser.',
    '5. Accessoire sans variante : une seule ligne, laissez Couleur / Stockage / RAM vides.',
    '6. L’onglet « Exemple » montre un produit avec 3 variantes. Il n’est pas importé.',
    '',
    'Import : Back-office › Produits › Importer depuis Excel. Le fichier est vérifié avant tout enregistrement.',
    'Un produit déjà présent avec le même nom est remplacé par la version du fichier.',
  ].forEach((t, i) => {
    const c = help.getCell(i + 1, 1);
    c.value = t;
    if (i === 0) c.font = { bold: true, size: 14 };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------- Lecture du fichier rempli ----------

export interface ParsedVariant {
  sku: string | null;
  color_name: string | null;
  color_hex: string | null;
  storage_gb: number | null;
  ram_gb: number | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
}
export interface ParsedProduct {
  row: number;
  name: string;
  slug: string;
  brandName: string | null;
  categoryId: string;
  short_description: string | null;
  description: string | null;
  specs: Record<string, string>;
  images: string[];
  has_5g: boolean;
  is_new: boolean;
  is_featured: boolean;
  status: 'active' | 'arriving' | 'hidden';
  warranty: string | null;
  compatible_with: string[];
  variants: ParsedVariant[];
}
export interface Issue {
  row: number;
  message: string;
}

/** Texte d’une cellule Excel quel que soit son type (texte enrichi, lien, formule, date…). */
function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v)
      return v.richText
        .map((r) => r.text)
        .join('')
        .trim();
    if ('hyperlink' in v) return String(v.hyperlink ?? v.text ?? '').trim();
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
    if ('text' in v) return String(v.text).trim();
  }
  return String(v).trim();
}

/** « 1 299,500 », « 1299.5 », 1299.5 → 1299.5 */
function toNumber(raw: string): number | null {
  if (!raw) return null;
  const s = raw.replace(/[\s\u00a0\u202f]|DT|TND|dt/g, '');
  const normalized =
    /,\d{1,3}$/.test(s) && !/\.\d{3},/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

const yes = (s: string) => /^(oui|o|yes|y|1|x|vrai|true)$/i.test(s.trim());
const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[›>/]/g, ' ').replace(/\s+/g, ' ').trim();

function parseSpecs(raw: string) {
  const out: Record<string, string> = {};
  for (const part of raw.split(/\||\r?\n/)) {
    const i = part.indexOf(':');
    if (i <= 0) continue;
    const k = part.slice(0, i).trim().slice(0, 60);
    const v = part
      .slice(i + 1)
      .trim()
      .slice(0, 300);
    if (k && v) out[k] = v;
  }
  return out;
}

export async function parseCatalog(buffer: Buffer, categories: CategoryRef[]) {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    return {
      products: [],
      errors: [{ row: 0, message: 'Fichier illisible : enregistrez-le au format Excel (.xlsx)' }],
      warnings: [],
    };
  }
  const ws = wb.getWorksheet('Produits') ?? wb.worksheets[0];
  if (!ws)
    return { products: [], errors: [{ row: 0, message: 'Onglet « Produits » introuvable' }], warnings: [] };

  // Colonnes repérées par leur titre (l’ordre peut changer)
  const index = new Map<Key, number>();
  ws.getRow(1).eachCell((cell, col) => {
    const h = norm(cellText(cell.value).replace('*', ''));
    const c = COLUMNS.find((x) => norm(x.header.replace('*', '')) === h);
    if (c) index.set(c.key, col);
  });
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  for (const req of ['name', 'category', 'price'] as const) {
    if (!index.has(req))
      errors.push({ row: 1, message: `Colonne « ${COLUMNS.find((c) => c.key === req)!.header} » manquante` });
  }
  if (errors.length) return { products: [], errors, warnings };

  const byCategory = new Map<string, string>();
  for (const c of categories) {
    byCategory.set(norm(categoryLabel(c)), c.id);
    if (!byCategory.has(norm(c.name))) byCategory.set(norm(c.name), c.id);
    byCategory.set(c.slug, c.id);
  }

  const groups = new Map<string, ParsedProduct>();
  const skus = new Set<string>();
  ws.eachRow({ includeEmpty: false }, (row, r) => {
    if (r === 1) return;
    const get = (k: Key) => (index.has(k) ? cellText(row.getCell(index.get(k)!).value) : '');
    const name = get('name');
    if (!name && !get('price')) return; // ligne vide
    if (!name) return void errors.push({ row: r, message: 'Nom du produit manquant' });
    if (name.length > 150)
      return void errors.push({ row: r, message: 'Nom trop long (150 caractères max.)' });

    const price = toNumber(get('price'));
    if (price === null || Number.isNaN(price) || price < 0)
      return void errors.push({ row: r, message: `Prix invalide « ${get('price')} »` });
    const compare = toNumber(get('compareAt'));
    if (Number.isNaN(compare))
      return void errors.push({ row: r, message: `Ancien prix invalide « ${get('compareAt')} »` });
    const stock = toNumber(get('stock'));
    if (Number.isNaN(stock) || (stock !== null && stock < 0))
      return void errors.push({ row: r, message: `Stock invalide « ${get('stock')} »` });
    const storage = toNumber(get('storage').replace(/go|gb/i, ''));
    const ram = toNumber(get('ram').replace(/go|gb/i, ''));
    if (Number.isNaN(storage) || Number.isNaN(ram))
      return void errors.push({ row: r, message: 'Stockage / RAM : nombre attendu (ex. 128)' });
    const hex = get('colorHex');
    if (hex && !/^#[0-9a-f]{6}$/i.test(hex))
      warnings.push({ row: r, message: `Code couleur « ${hex} » ignoré (format #RRGGBB)` });
    const sku = get('sku') || null;
    if (sku) {
      if (skus.has(sku.toLowerCase()))
        return void errors.push({ row: r, message: `Référence « ${sku} » en double dans le fichier` });
      skus.add(sku.toLowerCase());
    }
    const variant: ParsedVariant = {
      sku,
      color_name: get('color') || null,
      color_hex: hex && /^#[0-9a-f]{6}$/i.test(hex) && get('color') ? hex.toUpperCase() : null,
      storage_gb: storage ? Math.round(storage) : null,
      ram_gb: ram ? Math.round(ram) : null,
      price: Math.round(price * 1000) / 1000,
      compare_at_price: compare && compare > price ? Math.round(compare * 1000) / 1000 : null,
      stock: Math.max(0, Math.trunc(stock ?? 0)),
    };
    if (compare && compare <= price)
      warnings.push({ row: r, message: 'Ancien prix ignoré : il doit être plus élevé que le prix' });

    const slug = slugify(name);
    const existing = groups.get(slug);
    if (existing) {
      existing.variants.push(variant);
      return;
    }
    const catRaw = get('category');
    const leaf = catRaw.split(/[›>/]/).pop() ?? catRaw;
    const categoryId =
      byCategory.get(norm(catRaw)) ??
      byCategory.get(slugify(catRaw)) ??
      byCategory.get(norm(leaf)) ??
      byCategory.get(slugify(leaf));
    if (!catRaw) return void errors.push({ row: r, message: 'Catégorie manquante' });
    if (!categoryId)
      return void errors.push({
        row: r,
        message: `Catégorie inconnue « ${catRaw} » (voir l’onglet Listes du modèle)`,
      });

    const statusRaw = norm(get('status'));
    const status = statusRaw ? STATUS[statusRaw as keyof typeof STATUS] : 'active';
    if (!status)
      warnings.push({ row: r, message: `Statut « ${get('status')} » inconnu : « En ligne » utilisé` });

    const images = get('images')
      .split(/\||\r?\n|\s+(?=https?:\/\/)/)
      .map((s) => s.trim())
      .filter(Boolean);
    const badImages = images.filter((u) => !/^https?:\/\/\S+$/i.test(u));
    if (badImages.length)
      warnings.push({
        row: r,
        message: `${badImages.length} lien(s) photo ignoré(s) (doivent commencer par https://)`,
      });

    groups.set(slug, {
      row: r,
      name,
      slug,
      brandName: get('brand') || null,
      categoryId,
      short_description: get('short').slice(0, 300) || null,
      description: get('description').slice(0, 10_000) || null,
      specs: parseSpecs(get('specs')),
      images: images.filter((u) => /^https?:\/\/\S+$/i.test(u)).slice(0, 10),
      has_5g: yes(get('has5g')),
      is_new: yes(get('isNew')),
      is_featured: yes(get('featured')),
      status: status ?? 'active',
      warranty: get('warranty').slice(0, 100) || null,
      compatible_with: [
        ...new Set(
          get('compatible')
            .split(/[|\n,;]/)
            .map((s) => s.trim().slice(0, 60))
            .filter((s) => s.length >= 2),
        ),
      ].slice(0, 40),
      variants: [variant],
    });
  });

  const products = [...groups.values()];
  for (const p of products) {
    // Deux lignes identiques (même couleur / stockage / RAM) dans un même produit
    const seen = new Set<string>();
    for (const v of p.variants) {
      const k = `${v.color_name}|${v.storage_gb}|${v.ram_gb}`;
      if (seen.has(k))
        warnings.push({
          row: p.row,
          message: `« ${p.name} » : deux variantes identiques (${k.replace(/\|/g, ' / ')})`,
        });
      seen.add(k);
    }
    if (!p.images.length) warnings.push({ row: p.row, message: `« ${p.name} » n’a pas de photo` });
  }
  if (!products.length && !errors.length)
    errors.push({ row: 0, message: 'Aucun produit trouvé dans l’onglet « Produits »' });
  return { products, errors, warnings };
}
