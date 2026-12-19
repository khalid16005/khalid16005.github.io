FROM node:24-bookworm-slim
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node:node /data
COPY v29/open.js v29/package.json /app/v29/
COPY api/server.js api/reader.js ./
RUN chmod 644 /app/api/package*.json /app/api/*.js /app/v29/*
USER node
ENV HOST=0.0.0.0 PORT=8787 QUOTA_FILE=/data/usage.sqlite
EXPOSE 8787
CMD ["node", "server.js"]
