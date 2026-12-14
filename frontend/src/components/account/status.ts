export const STATUS: Record<string, { label: string; cls: string }> = {
  nouvelle: { label: 'Nouvelle', cls: 'bg-[#f4f4f5] text-ink' },
  confirmee: { label: 'Confirmée', cls: 'bg-[#eef2ff] text-[#3730a3]' },
  en_preparation: { label: 'En préparation', cls: 'bg-brand-soft text-brand-darker' },
  en_livraison: { label: 'En cours de livraison', cls: 'bg-brand-soft text-brand-darker' },
  livree: { label: 'Livrée', cls: 'bg-[#ecfdf3] text-success' },
  annulee: { label: 'Annulée', cls: 'bg-[#f4f4f5] text-muted' },
  retournee: { label: 'Retournée', cls: 'bg-[#f4f4f5] text-muted' },
};
