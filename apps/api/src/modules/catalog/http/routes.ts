import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { invalidFile, unauthenticated, validationFailed } from '../../../shared/errors.js';
import {
  adjustInventory,
  bulkUpdateProducts,
  createCategory,
  createCollection,
  createProduct,
  deleteCategory,
  deleteCollection,
  deleteProduct,
  getProduct,
  getTaxonomy,
  listProducts,
  updateCategory,
  updateCollection,
  updateProduct,
  uploadImage,
  type Actor,
  type CatalogDeps,
} from '../application/useCases.js';
import type { CategoryRecord, CollectionView, ProductRecord } from '../domain/types.js';

const idParams = z.object({ id: z.string().min(1) });

const listQuery = z.object({
  q: z.string().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  categoryId: z.string().min(1).optional(),
  collectionId: z.string().min(1).optional(),
  cursor: z.string().min(1).optional(),
  // El contrato ya acota 1 a 100; el valor por defecto es el que declara.
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

type ProductView = JsonResponse<'getCatalogProduct', 200>;
type CategoryView = JsonResponse<'createCatalogCategory', 201>;
type CollectionViewBody = JsonResponse<'createCatalogCollection', 201>;

const toProductView = (product: ProductRecord): ProductView => ({
  id: product.id,
  title: product.title,
  slug: product.slug,
  descriptionHtml: product.descriptionHtml,
  status: product.status,
  categoryId: product.categoryId,
  collectionIds: product.collectionIds,
  tags: product.tags,
  images: product.images,
  seoTitle: product.seoTitle,
  seoDescription: product.seoDescription,
  optionNames: product.optionNames,
  variants: product.variants,
  trackInventory: product.trackInventory,
  tax: product.tax,
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});

const toCategoryView = (category: CategoryRecord): CategoryView => ({
  id: category.id,
  name: category.name,
  image: category.image,
});

const toCollectionView = (collection: CollectionView): CollectionViewBody => ({
  id: collection.id,
  name: collection.name,
  productCount: collection.productCount,
});

const isTooLarge = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && Reflect.get(error, 'code') === 'FST_REQ_FILE_TOO_LARGE';

export const createCatalogRoutes =
  (deps: CatalogDeps): RouteModule =>
  (app, kit) => {
    /** El negocio y la persona salen del token, nunca del cuerpo ni de la ruta. */
    const actorOf = (auth: { userId: string; tenantId: string } | null): Actor => {
      if (!auth) {
        throw unauthenticated();
      }
      return { userId: auth.userId, tenantId: auth.tenantId };
    };

    kit.define(app, 'listCatalogProducts', async (request) => {
      const parsed = listQuery.safeParse(request.query);
      if (!parsed.success) {
        throw validationFailed(parsed.error.issues.map((issue) => ({ field: issue.path.join('.'), error: 'El valor no es válido.' })));
      }
      const page = await listProducts(deps, actorOf(request.auth), parsed.data);
      const body: JsonResponse<'listCatalogProducts', 200> = {
        items: page.items.map(toProductView),
        nextCursor: page.nextCursor,
        total: page.total,
      };
      return body;
    });

    kit.define(app, 'createCatalogProduct', async (request, reply) => {
      const created = await createProduct(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(toProductView(created));
    });

    kit.define(app, 'getCatalogProduct', async (request) => {
      const { id } = idParams.parse(request.params);
      return toProductView(await getProduct(deps, actorOf(request.auth), id));
    });

    kit.define(app, 'updateCatalogProduct', async (request) => {
      const { id } = idParams.parse(request.params);
      return toProductView(await updateProduct(deps, actorOf(request.auth), id, request.body));
    });

    kit.define(app, 'deleteCatalogProduct', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      await deleteProduct(deps, actorOf(request.auth), id);
      return reply.code(204).send();
    });

    kit.define(app, 'bulkUpdateCatalogProducts', async (request) => {
      const updatedCount = await bulkUpdateProducts(deps, actorOf(request.auth), request.body);
      const body: JsonResponse<'bulkUpdateCatalogProducts', 200> = { updatedCount };
      return body;
    });

    kit.define(app, 'adjustCatalogInventory', async (request) => {
      const { id } = idParams.parse(request.params);
      return toProductView(await adjustInventory(deps, actorOf(request.auth), id, request.body));
    });

    kit.define(app, 'getCatalogTaxonomy', async (request) => {
      const taxonomy = await getTaxonomy(deps, actorOf(request.auth));
      const body: JsonResponse<'getCatalogTaxonomy', 200> = {
        categories: taxonomy.categories.map(toCategoryView),
        collections: taxonomy.collections.map(toCollectionView),
      };
      return body;
    });

    kit.define(app, 'uploadCatalogImage', async (request) => {
      const actor = actorOf(request.auth);
      const file = await request.file();
      if (!file) {
        throw invalidFile('Adjunta una imagen.');
      }
      let bytes: Buffer;
      try {
        bytes = await file.toBuffer();
      } catch (error) {
        if (isTooLarge(error)) {
          throw invalidFile('La imagen debe pesar máximo 2 MB.');
        }
        throw error;
      }
      const body: JsonResponse<'uploadCatalogImage', 200> = await uploadImage(deps, actor, bytes);
      return body;
    });

    kit.define(app, 'createCatalogCategory', async (request, reply) => {
      const created = await createCategory(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(toCategoryView(created));
    });

    kit.define(app, 'updateCatalogCategory', async (request) => {
      const { id } = idParams.parse(request.params);
      return toCategoryView(await updateCategory(deps, actorOf(request.auth), id, request.body));
    });

    kit.define(app, 'deleteCatalogCategory', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      await deleteCategory(deps, actorOf(request.auth), id);
      return reply.code(204).send();
    });

    kit.define(app, 'createCatalogCollection', async (request, reply) => {
      const created = await createCollection(deps, actorOf(request.auth), request.body);
      return reply.code(201).send(toCollectionView(created));
    });

    kit.define(app, 'updateCatalogCollection', async (request) => {
      const { id } = idParams.parse(request.params);
      return toCollectionView(await updateCollection(deps, actorOf(request.auth), id, request.body));
    });

    kit.define(app, 'deleteCatalogCollection', async (request, reply) => {
      const { id } = idParams.parse(request.params);
      await deleteCollection(deps, actorOf(request.auth), id);
      return reply.code(204).send();
    });
  };
