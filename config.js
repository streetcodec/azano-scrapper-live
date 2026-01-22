import dotenv from 'dotenv';

dotenv.config();

// Matching new scraper structure (azano-scrapper-main)
// Supports: Amazon, AliExpress, eBay, FNAC

// ScrapingDog API (for Amazon and eBay)
export const SCRAPINGDOG_API_KEY = process.env.SCRAPINGDOG_API_KEY;
export const ZIP_CODE = process.env.ZIP_CODE || '110001';

// Apify API (for AliExpress and FNAC)
export const APIFY_TOKEN = process.env.APIFY_TOKEN;

// eBay specific config
export const STPOS = process.env.STPOS || '75001'; // Shipping postal code
export const FCID = process.env.FCID || '71'; // eBay category ID

// Supabase config
export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

// At least one API key must be present
if (!SCRAPINGDOG_API_KEY && !APIFY_TOKEN) {
  throw new Error('Missing required API keys: At least one of SCRAPINGDOG_API_KEY or APIFY_TOKEN must be set');
}

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Missing required environment variables: SUPABASE_URL, SUPABASE_KEY');
}

