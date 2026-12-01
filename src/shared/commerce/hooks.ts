import { commerceKeys } from './queryKeys';
import { usePreviewMode } from './previewMode';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { t } from '@/shared/i18n';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '../api/client';
import { mapProductSummary, mapProductDetail, mapCart } from './mappers';
import { analytics } from '../analytics';

const CART_STORAGE_KEY = 'store_cart_id';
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

/** Id del carrito guardado y vigente; null si no hay, venció o el valor es antiguo/inválido. */
const readStoredCartId = (): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return null;
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed !== 'object' || parsed === null ||
      !('id' in parsed) || typeof parsed.id !== 'string' ||
      !('expiresAt' in parsed) || typeof parsed.expiresAt !== 'number' ||
      Date.now() > parsed.expiresAt
    ) {
      return null;
    }
    return parsed.id;
  } catch {
    return null;
  }
};

/** Descarta ese carrito solo si sigue siendo el guardado: una lectura tardía no debe borrar el que lo reemplazó. */
const clearStoredCartId = (goneId: string): void => {
  if (readStoredCartId() !== goneId) return;
  localStorage.removeItem(CART_STORAGE_KEY);
  notifyCartId();
};

/** 404 de un carrito: no existe o venció. Una tienda no disponible también responde 404 y no descarta nada. */
const isCartGone = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404 && error.code !== 'store_unavailable' && error.code !== 'store_not_found';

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
      if (e.key === CART_STORAGE_KEY) {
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
      try {
        const { data } = await apiClient.GET('/store/carts/{id}', { params: { path: { id: cartId } } });
        if (!data) throw new Error(t('storefront.cart.loadError'));
        return mapCart(data);
      } catch (error) {
        // Solo un 404 significa «ese carrito ya no existe»; un error de servidor no debe borrar el carrito de la persona.
        if (!isCartGone(error)) throw error;
        clearStoredCartId(cartId);
        return null;
      }
    },
    enabled: !!cartId,
  });

  const saveCartIdToStorage = (id: string) => {
    const cartData = {
      id,
      expiresAt: Date.now() + CART_EXPIRY_MS,
    };
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartData));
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

  const cartStillExists = async (id: string): Promise<boolean> => {
    try {
      await apiClient.GET('/store/carts/{id}', { params: { path: { id } } });
      return true;
    } catch (error) {
      return !isCartGone(error);
    }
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

      const postLine = async (id: string) => {
        const { data: updated } = await apiClient.POST('/store/carts/{id}/items', {
          params: { path: { id } },
          body: { productId, variantId: variantId || null, quantity },
        });
        if (!updated) throw new Error(t('storefront.cart.createError'));
        return updated;
      };

      let data: Awaited<ReturnType<typeof postLine>>;
      try {
        data = await postLine(activeId);
      } catch (error) {
        // El carrito recién creado se conserva aunque falle la línea: así no quedan carritos huérfanos.
        if (createdId) {
          saveCartIdToStorage(createdId);
          throw error;
        }
        // El carrito guardado venció: se descarta y la línea entra en uno nuevo.
        if (!isCartGone(error) || (await cartStillExists(activeId))) throw error;
        clearStoredCartId(activeId);
        createdId = await createCartId();
        if (!createdId) throw error;
        data = await postLine(createdId);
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
    // Si falló porque el carrito ya no existe, al releerlo se descarta.
    onError: () => queryClient.invalidateQueries({ queryKey: commerceKeys.cartAll }),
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
