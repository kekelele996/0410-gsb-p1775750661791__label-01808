# 使用官方 Node.js 镜像（支持 ARM64 和 AMD64）
# node:18-alpine 官方镜像支持多平台架构
FROM node:18-alpine

# 设置工作目录
WORKDIR /app

# 复制 package.json（这里不强制要求 package-lock.json，避免在没有 lock 文件时构建失败）
COPY package.json ./

# 安装依赖（生产环境）
# 使用 npm install 而不是 npm ci，以兼容无 package-lock.json 的情况
RUN npm install --only=production && npm cache clean --force

# 复制应用代码
COPY . .

# 暴露端口
EXPOSE 3000

# 启动应用
CMD ["node", "index.js"]
