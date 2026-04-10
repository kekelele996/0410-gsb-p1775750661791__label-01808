# 构建阶段：使用官方 Node.js 镜像（支持 ARM64 和 AMD64）
FROM node:18-alpine AS builder

WORKDIR /app

COPY package.json ./

RUN npm install && npm cache clean --force

COPY . .

RUN npm run build

# 生产环境：使用 nginx 提供静态文件服务
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
