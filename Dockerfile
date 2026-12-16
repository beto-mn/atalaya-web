# Build stage: compiles the static app. It needs only the committed API types,
# not a running core.
FROM node:26.15.0-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Final stage: serves the static files. The proxy configuration (`/api` and the
# fallback to `index.html`) is mounted by the deployment, not baked into the image.
FROM nginx:1.31.11-alpine@sha256:25a0ee122bb000ec1286aa01f6dd34c8e01fb1a2c730e723398c513093cdc2c8
COPY --from=build /app/dist /usr/share/nginx/html
