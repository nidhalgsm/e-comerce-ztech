'use client';

import { PageHeader } from '@/components/admin/ui';
import { ProductEditor } from '@/components/admin/product-editor';

export default function NewProductPage() {
  return (
    <>
      <PageHeader back={{ href: '/admin/produits', label: 'Produits' }} title="Nouveau produit" />
      <ProductEditor />
    </>
  );
}
