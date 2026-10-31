import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { storeTenantKey } from '@/shared/commerce/hooks';
import { DS_SAMPLE_STORE_CONFIG } from '../storeSamples.constants';
import { StoreShellGroup } from './store/StoreShellGroup';
import { StoreHomeGroup } from './store/StoreHomeGroup';
import { StoreListingGroup } from './store/StoreListingGroup';
import { StoreProductGroup } from './store/StoreProductGroup';
import { StoreCheckoutGroup } from './store/StoreCheckoutGroup';

/** Caché propia con la configuración de muestra: el pie y el aviso legal se ven sin depender de la tienda real. */
const createSampleClient = (): QueryClient => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(commerceKeys.storeConfig(storeTenantKey()), DS_SAMPLE_STORE_CONFIG);
  return client;
};

/** La tienda pública, en el orden del flujo de compra: marco, inicio, listado, ficha y carrito hasta la confirmación. */
export const StoreSection: React.FC = () => {
  const [client] = useState(createSampleClient);

  return (
    <QueryClientProvider client={client}>
      <div className="space-y-10">
        <StoreShellGroup />
        <StoreHomeGroup />
        <StoreListingGroup />
        <StoreProductGroup />
        <StoreCheckoutGroup />
      </div>
    </QueryClientProvider>
  );
};
