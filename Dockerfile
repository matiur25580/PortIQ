FROM node:22-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm install

FROM base AS api-build
COPY tsconfig.base.json ./
COPY apps/api ./apps/api
RUN npm run build --workspace @portiq/api
ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@portiq/api"]
