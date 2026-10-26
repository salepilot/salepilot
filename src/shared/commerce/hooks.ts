import { useState, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { mapProductSummary, mapProductDetail, mapCart } from './mappers';
import { analytics } from '../analytics';

const CART_STORAGE_KEY = 'store_cart_id';
const CART_EXPIRY_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export const useProducts = (params?: { q?: string; category?: string; sort?: 'price_asc' | 'price_desc' | 'newest' | 'popular' }) => {
  return useQuery({
    queryKey: ['products', params],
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

export const useProduct = (slug: string) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['product', slug],
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/store/products/{slug}', { params: { path: { slug } } });
      if (error || !data) return null;
      return mapProductDetail(data);
    },
    enabled: !!slug,
  });

  const prefetchProduct = useCallback(async () => {
    if (!slug) return;
    await queryClient.prefetchQuery({
      queryKey: ['product', slug],
      queryFn: async () => {
        const { data, error } = await apiClient.GET('/store/products/{slug}', { params: { path: { slug } } });
        if (error || !data) return null;
        return mapProductDetail(data);
      },
      staleTime: 1000 * 60 * 5, // 5 minutes
    });
  }, [slug, queryClient]);

  return { ...query, prefetchProduct };
};

export const useCategories = () => {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/categories');
      return data?.items || [];
    },
  });
};

export const useSearchSuggestions = (q: string) => {
  return useQuery({
    queryKey: ['search-suggestions', q],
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
  return useQuery({
    queryKey: ['store-config'],
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/config');
      return data;
    },
  });
};

export const useCart = () => {
  const queryClient = useQueryClient();

  const getValidCartId = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return null;

    try {
      const { id, expiresAt } = JSON.parse(stored);
      if (Date.now() > expiresAt) {
        localStorage.removeItem(CART_STORAGE_KEY);
        return null;
      }
      return id;
    } catch {
      return stored; // Fallback for old string IDs
    }
  }, []);

  const [cartId, setCartId] = useState<string | null>(getValidCartId());

  // Cross-tab synchronization via storage event
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) {
        const newValidId = getValidCartId();
        setCartId(newValidId);
        queryClient.invalidateQueries({ queryKey: ['cart'] });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [getValidCartId, queryClient]);

  const { data: cart, isLoading, error, refetch } = useQuery({
    queryKey: ['cart', cartId],
    queryFn: async () => {
      if (!cartId) return null;
      const { data, error: apiErr, response } = await apiClient.GET('/store/carts/{id}', {
        params: { path: { id: cartId } },
      });
      if (apiErr || (response && response.status === 404)) {
        localStorage.removeItem(CART_STORAGE_KEY);
        setCartId(null);
        return null;
      }
      return mapCart(data);
    },
    enabled: !!cartId,
  });

  const saveCartIdToStorage = (id: string) => {
    const cartData = {
      id,
      expiresAt: Date.now() + CART_EXPIRY_MS,
    };
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartData));
    setCartId(id);
  };

  const createCart = async () => {
    const { data } = await apiClient.POST('/store/carts', {});
    if (data && 'id' in data && data.id) {
      saveCartIdToStorage(data.id);
      queryClient.setQueryData(['cart', data.id], data);
      return data.id;
    }
    return null;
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
      let activeId = cartId;
      if (!activeId) {
        activeId = await createCart();
      }
      if (!activeId) throw new Error('No se pudo crear el carrito');

      const { data, error: apiErr } = await apiClient.POST('/store/carts/{id}/items', {
        params: { path: { id: activeId } },
        body: { productId, variantId: variantId || null, quantity },
      });

      if (apiErr) {
        throw apiErr;
      }

      // Track analytics
      analytics.track('add_to_cart', {
        product_id: productId,
        variant_id: variantId || undefined,
        quantity,
      });

      return mapCart(data);
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(['cart', updatedCart.id], updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const updateQuantityMutation = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      if (!cartId) throw new Error('No hay carrito activo');
      const { data, error: apiErr } = await apiClient.PATCH('/store/carts/{id}/items/{itemId}', {
        params: { path: { id: cartId, itemId } },
        body: { quantity },
      });

      if (apiErr) throw apiErr;
      return mapCart(data);
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(['cart', updatedCart.id], updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async ({ itemId, productId }: { itemId: string; productId?: string }) => {
      if (!cartId) throw new Error('No hay carrito activo');
      const { data, error: apiErr } = await apiClient.DELETE('/store/carts/{id}/items/{itemId}', {
        params: { path: { id: cartId, itemId } },
      });

      if (apiErr) throw apiErr;

      if (productId) {
        analytics.track('remove_from_cart', {
          product_id: productId,
        });
      }

      return mapCart(data);
    },
    onSuccess: (updatedCart) => {
      if (updatedCart && 'id' in updatedCart) {
        queryClient.setQueryData(['cart', updatedCart.id], updatedCart);
      }
      queryClient.invalidateQueries({ queryKey: ['cart'] });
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
