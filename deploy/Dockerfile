FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production

# 只安装 API 服务所需依赖，不构建也不包含 Web 前端
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY server ./server

EXPOSE 18787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:18787/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
