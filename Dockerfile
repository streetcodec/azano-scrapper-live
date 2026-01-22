
# Use lightweight Node.js image
FROM node:20-alpine

# Create app directory
WORKDIR /usr/src/app

# Copy package files first
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Install Puppeteer dependencies (if scraping locally, usually Scraper APIs are better for Render)
# But we need basic system libs just in case
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Environment variables for Puppeteer
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Copy app source
COPY . .

# Start the bot
CMD [ "node", "index.js" ]
