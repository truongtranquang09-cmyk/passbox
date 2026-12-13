# syntax=docker/dockerfile:1
# Ngữ cảnh build là THƯ MỤC GỐC repo (cần cả contracts/):
#   docker build -f frontend/Dockerfile -t passbox-frontend .
FROM node:22-alpine AS build
WORKDIR /repo
COPY contracts ./contracts
# Sinh lại type từ OpenAPI giống CI để bảo đảm khớp contract.
RUN cd contracts/typescript && npm ci && npm run gen:types
COPY frontend/package.json frontend/package-lock.json ./frontend/
WORKDIR /repo/frontend
RUN npm ci
COPY frontend ./
# Mặc định cùng origin: nginx chuyển /v1 và /ws tới backend nên không cần CORS.
ARG VITE_API_BASE_URL=/v1
ARG VITE_WS_URL=/ws/orders
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_WS_URL=$VITE_WS_URL \
    VITE_ENABLE_WS_SIMULATOR=false
RUN npm run build

FROM nginx:1.27-alpine
# Image nginx tự chạy envsubst cho /etc/nginx/templates/*.template → /etc/nginx/conf.d/ (chỉ thay biến môi trường đã khai báo).
COPY frontend/deploy/default.conf.template /etc/nginx/templates/default.conf.template
COPY frontend/deploy/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /repo/frontend/dist /usr/share/nginx/html
ENV BACKEND_URL=http://backend:8080
EXPOSE 80
HEALTHCHECK --interval=30s CMD wget -qO- http://127.0.0.1/healthz || exit 1
