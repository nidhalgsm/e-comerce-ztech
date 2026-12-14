'use client';

import { use } from 'react';
import { useAdminData } from '@/components/admin/use-admin';
import { PageHeader, Skeleton } from '@/components/admin/ui';
import { ProductEditor, type Product } from '@/components/admin/product-editor';
import { Alert } from '@/components/ui/field';

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useAdminData<Product>(`/products/${id}`);
  return (
    <>
      <PageHeader back={{ href: '/admin/produits', label: 'Produits' }} title={data?.name ?? 'Produit'} />
      {error && <Alert>{error}</Alert>}
      {data ? <ProductEditor key={data.id} product={data} /> : !error && <Skeleton className="h-[70vh]" />}
    </>
  );
}
