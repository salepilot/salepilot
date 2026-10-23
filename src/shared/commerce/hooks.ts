import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { mapProductSummary, mapProductDetail } from './mappers';

const CART_STORAGE_KEY = 'store_cart_id';

export const useProducts = (params?: { q?: string; category?: string; sort?: 'price_asc' | 'price_desc' | 'newest' | 'popular' }) => {
  return useQuery({
    queryKey: ['products', params],
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/products', { params: { query: params } });
      return {
        items: data?.items.map(mapProductSummary) || [],
        nextCursor: data?.nextCursor,
      };
    },
  });
};

export const useProduct = (slug: string) => {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: async () => {
      const { data } = await apiClient.GET('/store/products/{slug}', { params: { path: { slug } } });
      return data ? mapProductDetail(data) : null;
    },
  });
};

const CART_EXPIRY_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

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
      return stored; // Fallback for old simple string IDs
    }
  }, []);

  const [cartId, setCartId] = useState<string | null>(getValidCartId());

  const { data: cart } = useQuery({
    queryKey: ['cart', cartId],
    queryFn: async () => {
      if (!cartId) return null;
      const { data } = await apiClient.GET('/store/cart/{id}', {
        params: { path: { id: cartId } }
      });
      return data;
    },
    enabled: !!cartId,
  });

  const createCart = async () => {
    const { data } = await apiClient.POST('/store/cart');
    if (data?.id) {
      const cartData = {
        id: data.id,
        expiresAt: Date.now() + CART_EXPIRY_MS
      };
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartData));
      setCartId(data.id);
      return data.id;
    }
    return null;
  };

  const addToCart = useMutation({
    mutationFn: async () => {
      // API call to add to cart
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  return { cart, addToCart: addToCart.mutate, createCart };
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
