# 多階段構建 Dockerfile 用於 React + Vite 應用程式
# Stage 1: 構建階段
FROM node:20-bookworm-slim AS build

# 設置工作目錄
WORKDIR /app

# 複製 package.json 和 package-lock.json
COPY package*.json ./

# 安裝依賴（包含 devDependencies）
RUN npm install --package-lock-only
RUN npm ci

# 複製源代碼
COPY . .

# 構建應用
RUN npm run build

# Stage 2: 生產階段
FROM nginx:alpine AS production

# 複製自定義 nginx 配置
COPY nginx.conf /etc/nginx/nginx.conf

# 從構建階段複製構建結果
COPY --from=build /app/dist /usr/share/nginx/html

# 暴露端口 (Cloud Run 使用 PORT 環境變數)
EXPOSE 8080

# 啟動 nginx
CMD ["sh", "-c", "nginx -g 'daemon off;'"]