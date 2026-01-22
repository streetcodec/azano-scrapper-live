# Scraper Live - Price Sync Service

## Overview
**scraper-live** is a scheduled price synchronization service that updates existing product prices in the database. It's designed to be deployed separately on Render as a cron job.

## Purpose
- **scraper-website**: Initial product scraping (finds new products by search query)
- **scraper-live**: Price updates (updates prices for existing products)

## Supported Platforms

### ✅ All 5 Platforms Supported:

1. **Amazon** (ScrapingDog API)
   - Endpoint: `https://api.scrapingdog.com/amazon`
   - Method: Product URL scraping
   - Returns: `price`, `original_price`, `discount_percent`

2. **AliExpress** (Apify)
   - Actor: `pintostudio/aliexpress-product-search`
   - Method: Product page scraping via Apify
   - Returns: `price`, `original_price`, `discount_percent`

3. **eBay** (ScrapingDog API)
   - Endpoint: `https://api.scrapingdog.com/ebay`
   - Method: Product URL scraping
   - Returns: `price`, `discount_percent`

4. **FNAC** (Apify)
   - Actor: `fayoussef~fnac-data-scraping`
   - Method: Product page scraping via Apify
   - Returns: `price`, `original_price`, `discount_percent`

5. **Interdiscount** (Puppeteer)
   - Method: Headless browser scraping
   - Uses: `puppeteer-extra` with stealth plugin
   - Returns: `price`, `original_price`, `discount_percent`

## Configuration

### Environment Variables Required:

Copy `.env.example` to `.env` and fill in your actual values:

```bash
cp .env.example .env
```

Then edit `.env` with your API keys and credentials.

**Required Variables:**
```env
# ScrapingDog API (for Amazon & eBay)
SCRAPINGDOG_API_KEY=your_key_here
ZIP_CODE=110001

# Apify API (for AliExpress & FNAC)
APIFY_TOKEN=your_token_here

# eBay specific
STPOS=75001
FCID=71

# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

See `.env.example` for detailed documentation of each variable.

## Deployment on Render

### 1. Create a New Web Service
- Connect your GitHub repository
- Root Directory: `scraper-live`
- Build Command: `npm install`
- Start Command: `npm start`

### 2. Set Environment Variables
Add all required environment variables in Render dashboard.

### 3. Set Up Cron Job
In Render, create a Cron Job:
- **Schedule**: `0 2 */4 * *` (every 4 days at 2 AM UTC)
- **Command**: `cd scraper-live && npm run sync`

Or use Render's Cron Job feature:
- **Service**: Select your scraper-live service
- **Schedule**: `0 2 */4 * *`
- **Command**: `npm run sync`

## How It Works

1. **Fetches products needing sync** (not synced in last 4 days)
2. **For each product offer**:
   - Determines platform (Amazon, AliExpress, etc.)
   - Calls platform-specific price scraper
   - Updates price, original_price, discount_percent in database
3. **Rate limiting**: 1 second delay between requests
4. **Error handling**: Increments `scrape_fail_count` on failure
5. **Inactive offers**: Marks offers inactive if not seen in 30 days

## Platform-Specific Implementation

### Amazon
```javascript
scrapeAmazonPrice(url, config)
→ ScrapingDog API: /amazon?url=...
→ Returns: { price, original_price, discount_percent }
```

### AliExpress
```javascript
scrapeAliExpressPrice(url, config)
→ Apify Actor: pintostudio/aliexpress-product-search
→ Input: { start_urls: [url] }
→ Returns: { price, original_price, discount_percent }
```

### eBay
```javascript
scrapeEbayPrice(url, config)
→ ScrapingDog API: /ebay?url=...
→ Returns: { price, discount_percent }
```

### FNAC
```javascript
scrapeFnacPrice(url, config)
→ Apify Actor: fayoussef~fnac-data-scraping
→ Input: { start_urls: [url] }
→ Returns: { price, original_price, discount_percent }
```

### Interdiscount
```javascript
scrapeInterdiscountPrice(url, config)
→ Puppeteer: Navigate to product page
→ Extract price from DOM
→ Returns: { price, original_price, discount_percent }
```

## Dependencies

```json
{
  "@supabase/supabase-js": "^2.89.0",
  "apify-client": "^2.8.2",
  "axios": "^1.13.2",
  "dotenv": "^17.2.3",
  "puppeteer-extra": "^3.3.6",
  "puppeteer-extra-plugin-stealth": "^2.11.2"
}
```

## Differences from scraper-website

| Feature | scraper-website | scraper-live |
|---------|----------------|--------------|
| **Purpose** | Find new products | Update existing prices |
| **Input** | Search query | Product URL |
| **Output** | New products inserted | Prices updated |
| **Platforms** | 5 (Amazon, AliExpress, eBay, FNAC, Interdiscount) | 5 (Same) |
| **Amazon** | Search API | Product URL API |
| **AliExpress** | Search via Apify | Product page via Apify |
| **eBay** | Search API | Product URL API |
| **FNAC** | Search via Apify | Product page via Apify |
| **Interdiscount** | Search via Puppeteer | Product page via Puppeteer |
| **Category Matching** | ✅ Yes | ❌ No (not needed) |
| **Product Insertion** | ✅ Yes | ❌ No (only price updates) |

## Testing Locally

```bash
cd scraper-live
npm install
npm run sync
```

## Notes

- **Rate Limiting**: 1 second delay between requests to avoid API limits
- **Batch Size**: Processes 100 products per run
- **Timeout**: 30 seconds per request
- **Error Handling**: Continues processing even if individual products fail
- **Logging**: Detailed console logs for monitoring

## Troubleshooting

### Missing API Keys
- Ensure all required environment variables are set
- Check Render environment variables configuration

### Puppeteer Issues (Interdiscount)
- Ensure Render instance has enough memory (512MB+)
- Puppeteer requires Chrome/Chromium binaries

### Apify Rate Limits
- Apify has rate limits on free tier
- Consider upgrading if hitting limits frequently

### Database Connection
- Verify `SUPABASE_SERVICE_ROLE_KEY` has write permissions
- Check Supabase project is active and accessible

# azano-scrapper-live
