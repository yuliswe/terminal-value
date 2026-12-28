FROM node:lts-slim
WORKDIR /app

# The postinstall script sets up a developer machine and is not needed here.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

# Rooms are saved here. Mount a volume on it so games survive a redeploy.
ENV DATA_DIR=/data
ENV PORT=3000
VOLUME /data
EXPOSE 3000

CMD ["node_modules/.bin/tsx", "src/index.ts"]
