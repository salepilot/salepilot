import { commerceKeys } from './queryKeys';
import { usePreviewMode } from './previewMode';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { t } from '@/shared/i18n';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { mapProductSummary, mapProductDetail, mapCart } from './mappers';
import { analytics } from '../analytics';

import { SURFACE_DOMAIN_DEFAULTS } from '../config/surface.defaults';

const CART_STORAGE_PREFIX = 'store_cart_id';
/** Clave anterior, sin distinguir la tienda: solo se lee para migrar y se borra. */
const LEGACY_CART_STORAGE_KEY = CART_STORAGE_PREFIX;
const CART_EXPIRY_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const NO_HOST_TENANT_KEY = 'server';

/** Identidad de la tienda para la caché: el host incluye subdominio y puerto en desarrollo. */
export const storeTenantKey = (): string =>
  typeof window !== 'undefined' && window.location?.host ? window.location.host : NO_HOST_TENANT_KEY;

const cartIdListeners = new Set<() => void>();
const notifyCartId = (): void => {
  cartIdListeners.forEach((listener) => listener());
};
const subscribeCartId = (listener: () => void): (() => void) => {
  cartIdListeners.add(listener);
  return () => {
    cartIdListeners.delete(listener);
  };
};

/**
 * Slug de la tienda según el host: subdominio de `salepilot.co` o `localhost`; en un dominio propio, el hostname completo.
 * Separa los carritos de tiendas distintas que comparten navegador (patrón Tenant-aware client storage).
 */
export const storeSlugFromHost = (host: string): string => {
  const hostname = host.toLowerCase().split(':')[0] ?? '';
  for (const domain of [SURFACE_DOMAIN_DEFAULTS.publicDomain, SURFACE_DOMAIN_DEFAULTS.localDomain]) {
    const suffix = `.${domain}`;
    if (hostname.endsWith(suffix) && hostname.length > suffix.length) {
      return hostname.slice(0, -suffix.length);
    }
  }
  return hostname || NO_HOST_TENANT_KEY;
};

/** Clave del carrito de la tienda actual: `store_cart_id:<slug>`. */
export const cartStorageKey = (): string =>
  `${CART_STORAGE_PREFIX}:${storeSlugFromHost(typeof window !== 'undefined' ? window.location?.host ?? '' : '')}`;

/** Lee `{ id, expiresAt }` vigente de un valor guardado; null si falta, venció o es inválido. */
const parseStoredCart = (stored: string | null): { id: string; expiresAt: number } | null => {
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed !== 'object' || parsed === null ||
      !('id' in parsed) || typeof parsed.id !== 'string' ||
      !('expiresAt' in parsed) || typeof parsed.expiresAt !== 'number' ||
      Date.now() > parsed.expiresAt
    ) {
      return null;
    }
    return { id: parsed.id, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
};

/**
 * Id del carrito guardado y vigente de ESTA tienda; null si no hay, venció o el valor es inválido.
 * Migración expand-and-contract: si falta la clave nueva y existe la antigua (sin tienda), se copia a la nueva
 * con su caducidad original y se borra la antigua. Solo se adopta el carrito antiguo en la primera tienda que lo lee.
 */
const readStoredCartId = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    const key = cartStorageKey();
    const current = localStorage.getItem(key);
    if (current !== null) return parseStoredCart(current)?.id ?? null;
    const legacyRaw = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
    if (legacyRaw === null) return null;
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    const legacy = parseStoredCart(legacyRaw);
    if (!legacy) return null;
    localStorage.setItem(key, JSON.stringify(legacy));
    return legacy.id;
  } catch {
    return null;
  }
};

const clearStoredCartId = (): void => {
  localStorage.removeItem(cartStorageKey());
  notifyCartId();
};

export const useProducts = (
  params?: { q?: string; category?: string; sort?: 'price_asc' | 'price_desc' | 'newest' | 'popular' },
  options: { enabled?: boolean } = {},
) => {
  return useQuery({
    queryKey: commerceKeys.products(params),
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/products', { params: { query: params } });
      return {
        items: data?.items.map(mapProductSummary) || [],
        nextCursor: data?.nextCursor,
        facets: data?.facets || [],
        priceRange: data?.priceRange || { minCop: 0, maxCop: 0 },
      };
    },
  });
};

/** Opciones de consulta reutilizables por la ficha, el asistente y la comparación. */
export const productQueryOptions = (slug: string) => ({
  queryKey: commerceKeys.product(slug),
  queryFn: async () => {
    const { data, error } = await apiClient.GET('/store/products/{slug}', { params: { path: { slug } } });
    if (error || !data) return null;
    return mapProductDetail(data);
  },
  enabled: !!slug,
});

export const useProduct = (slug: string) => {
  const queryClient = useQueryClient();

  const query = useQuery(productQueryOptions(slug));

  const prefetchProduct = useCallback(async () => {
    if (!slug) return;
    await queryClient.prefetchQuery({
      ...productQueryOptions(slug),
      staleTime: 1000 * 60 * 5, // 5 minutes
    });
  }, [slug, queryClient]);

  return { ...query, prefetchProduct };
};

/**
 * Prefetch de la ficha bajo demanda (hover, foco o toque) sin suscribirse a la consulta (R10-TI-01).
 * Una tarjeta de listado lo usa en lugar de `useProduct`, que monta un `useQuery` activo por tarjeta.
 */
export const useProductPrefetch = (slug: string) => {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    if (!slug) return;
    await queryClient.prefetchQuery({ ...productQueryOptions(slug), staleTime: 1000 * 60 * 5 });
  }, [slug, queryClient]);
};

/** Opciones de consulta para hidratar un producto cuando solo se conoce su id (asistente). */
export const productByIdQueryOptions = (id: string) => ({
  queryKey: commerceKeys.productById(id),
  queryFn: async () => {
    const { data, error } = await apiClient.GET('/store/products/by-id/{id}', { params: { path: { id } } });
    if (error || !data) return null;
    return mapProductDetail(data);
  },
  enabled: !!id,
});

export const useProductById = (id: string) => useQuery(productByIdQueryOptions(id));

export const useCategories = () => {
  return useQuery({
    queryKey: commerceKeys.categories,
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/categories');
      return data?.items || [];
    },
  });
};

export const useSearchSuggestions = (q: string) => {
  return useQuery({
    queryKey: commerceKeys.searchSuggestions(q),
    queryFn: async () => {
      if (q.length < 2) return { products: [], categories: [] };
      const { data } = await apiClient.GET('/store/search/suggestions', {
        params: { query: { q } },
      });
      return data || { products: [], categories: [] };
    },
    enabled: q.length >= 2,
  });
};

export const useStoreConfig = () => {
  const isPreview = usePreviewMode();
  return useQuery({
    queryKey: commerceKeys.storeConfig(storeTenantKey()),
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/config');
      return data;
    },
    // En la vista previa la configuración llega del editor por `postMessage`; no se pide a la tienda publicada.
    enabled: !isPreview,
  });
};

export const useCart = () => {
  const queryClient = useQueryClient();
  const isPreview = usePreviewMode();

  // Todas las instancias (encabezado, ficha, carrito) leen el mismo id: si una crea el carrito, las demás se enteran.
  const storedCartId = useSyncExternalStore(subscribeCartId, readStoredCartId, () => null);
  // La vista previa nunca muestra ni toca el carrito de quien está editando.
  const cartId = isPreview ? null : storedCartId;

  // Otras pestañas: el evento storage solo llega desde ellas.
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === cartStorageKey() || e.key === LEGACY_CART_STORAGE_KEY) {
        notifyCartId();
        queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [queryClient]);

  const { data: cart, isLoading, error, refetch } = useQuery({
    queryKey: commerceKeys.cart(cartId),
    queryFn: async () => {
      if (!cartId) return null;
      const { data, error: apiErr, response } = await apiClient.GET('/store/carts/{id}', {
        params: { path: { id: cartId } },
      });
      // Solo un 404 significa «ese carrito ya no existe»; un error de servidor no debe borrar el carrito de la persona.
      if (response && response.status === 404) {
        clearStoredCartId();
        return null;
      }
      if (apiErr || !data) throw apiErr ?? new Error(t('storefront.cart.loadError'));
      return mapCart(data);
    },
    enabled: !!cartId,
  });

  const saveCartIdToStorage = (id: string) => {
    const cartData = {
      id,
      expiresAt: Date.now() + CART_EXPIRY_MS,
    };
    localStorage.setItem(cartStorageKey(), JSON.stringify(cartData));
    notifyCartId();
  };

  /**
   * Crea el carrito sin publicar todavía su id. Así el primer `addToCart` termina de escribir la línea
   * antes de que las demás instancias de `useCart` disparen un GET, que podría devolver el carrito vacío
   * y pisar la respuesta con la línea recién agregada.
   */
  const createCartId = async (): Promise<string | null> => {
    const { data } = await apiClient.POST('/store/carts', {});
    if (data && 'id' in data && data.id) {
      queryClient.setQueryData(commerceKeys.cart(data.id), data);
      return data.id;
    }
    return null;
  };

  const createCart = async () => {
    // La vista previa del editor nunca crea un carrito real.
    if (isPreview) return null;
    const id = await createCartId();
    if (id) saveCartIdToStorage(id);
    return id;
  };

  const addToCartMutation = useMutation({
    mutationFn: async ({
      productId,
      variantId,
      quantity,
    }: {
      productId: string;
      variantId?: string;
      quantity: number;
    }) => {
      if (isPreview) throw new Error(t('storefront.preview.purchaseDisabled'));
      let activeId = cartId;
      let createdId: string | null = null;
      if (!activeId) {
        activeId = await createCartId();
        createdId = activeId;
      }
      if (!activeId) throw new Error(t('storefront.cart.createError'));

      const { data, error: apiErr } = await apiClient.POST('/store/carts/{id}/items', {
        params: { path: { id: activeId } },
        body: { productId, variantId: variantId || null, quantity },
      });

      if (apiErr) {
        if (createdId) saveCartIdToStorage(createdId);
        throw apiErr;
      }

      // Track analytics
      analytics.track(STORE_EVENTS.addToCart, {
        product_id: productId,
        variant_id: variantId || undefined,
        quantity,
      });

      const updatedCart = mapCart(data);
      if (createdId) {
        // La caché ya tiene la línea y el id se publica después: el carrito aparece lleno sin un GET intermedio.
        queryClient.setQueryData(commerceKeys.cart(updatedCart.id), updatedCart);
        saveCartIdToStorage(updatedCart.id);
      }
      return updatedCart;
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(commerceKeys.cart(updatedCart.id), updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
    },
  });

  const updateQuantityMutation = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      if (isPreview) throw new Error(t('storefront.preview.purchaseDisabled'));
      if (!cartId) throw new Error(t('storefront.cart.noActiveCart'));
      const { data, error: apiErr } = await apiClient.PATCH('/store/carts/{id}/items/{itemId}', {
        params: { path: { id: cartId, itemId } },
        body: { quantity },
      });

      if (apiErr) throw apiErr;
      return mapCart(data);
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(commerceKeys.cart(updatedCart.id), updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async ({ itemId, productId }: { itemId: string; productId?: string }) => {
      if (isPreview) throw new Error(t('storefront.preview.purchaseDisabled'));
      if (!cartId) throw new Error(t('storefront.cart.noActiveCart'));
      const { data, error: apiErr } = await apiClient.DELETE('/store/carts/{id}/items/{itemId}', {
        params: { path: { id: cartId, itemId } },
      });

      if (apiErr) throw apiErr;

      if (productId) {
        analytics.track(STORE_EVENTS.removeFromCart, {
          product_id: productId,
        });
      }

      return mapCart(data);
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(commerceKeys.cart(updatedCart.id), updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll });
    },
  });

  return {
    cart,
    cartId,
    isLoading,
    error,
    refetch,
    createCart,
    addToCart: addToCartMutation.mutateAsync,
    isAddingToCart: addToCartMutation.isPending,
    addToCartError: addToCartMutation.error,
    updateQuantity: updateQuantityMutation.mutateAsync,
    isUpdatingQuantity: updateQuantityMutation.isPending,
    removeItem: removeItemMutation.mutateAsync,
    isRemovingItem: removeItemMutation.isPending,
  };
};
