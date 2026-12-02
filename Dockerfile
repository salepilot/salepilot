# Imagen del API (Railway). Se construye desde la raíz del monorepo: el API lee `api/openapi.yaml` y usa los paquetes `packages/*`.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/admin/package.json apps/admin/
COPY packages ./packages
# Los workspaces necesitan sus package.json para resolver; las dependencias de desarrollo (tsx, tipos) hacen falta para arrancar.
RUN npm ci --include=dev --workspace=@salepilot/api --include-workspace-root=false
COPY api ./api
COPY apps/api ./apps/api
EXPOSE 8080
CMD ["npm", "-w", "apps/api", "run", "start"]
