import { z } from 'zod';

/** Téléphone tunisien : 8 chiffres, avec ou sans +216. Renvoie le format +216XXXXXXXX. */
export const tnPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d]/g, ''))
  .refine((v) => /^(216)?[2-9]\d{7}$/.test(v), 'Numéro de téléphone tunisien invalide (8 chiffres)')
  .transform((v) => `+216${v.slice(-8)}`);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const csvList = z
  .string()
  .optional()
  .transform((v) =>
    v
      ? v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined,
  );

export const csvInts = csvList.transform((list) =>
  list ? list.map(Number).filter((n) => Number.isInteger(n) && n > 0) : undefined,
);
