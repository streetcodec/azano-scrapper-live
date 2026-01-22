/**
 * Platform-specific price scraping for scraper-live
 * Supports: Amazon, AliExpress, eBay, FNAC, Interdiscount
 */

/**
 * Scrape current price from Amazon product URL
 */
export async function scrapeAmazonPrice(url, config) {
  const { SCRAPINGDOG_API_KEY } = config;
  
  const params = new URLSearchParams({
    api_key: SCRAPINGDOG_API_KEY,
    url: url,
    domain: "in"
  });

  const response = await fetch(
    `https://api.scrapingdog.com/amazon?${params.toString()}`,
    {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(30000)
    }
  );

  if (!response.ok) {
    throw new Error(`Amazon API error: ${response.status}`);
  }

  const product = await response.json();

  if (!product || !product.price) {
    return { success: false, price: null };
  }

  const rawPrice = product.price || null;
  const priceAmount = rawPrice ? parseFloat(rawPrice.replace(/[^\d.]/g, "")) : null;
  const originalPrice = product.original_price 
    ? parseFloat(String(product.original_price).replace(/[^\d.]/g, "")) 
    : null;

  const couponText = product.coupon_text || null;
  let discountPercent = null;

  if (couponText) {
    const match = couponText.match(/(\d+)/);
    if (match) {
      discountPercent = parseInt(match[1], 10);
      if (discountPercent && priceAmount && !originalPrice) {
        return {
          success: true,
          price: priceAmount,
          original_price: priceAmount / (1 - discountPercent / 100),
          discount_percent: discountPercent
        };
      }
    }
  }

  return {
    success: true,
    price: priceAmount,
    original_price: originalPrice,
    discount_percent: discountPercent
  };
}

/**
 * Scrape current price from AliExpress product URL
 */
export async function scrapeAliExpressPrice(url, config) {
  const { APIFY_TOKEN } = config;
  
  if (!APIFY_TOKEN) {
    return { success: false, price: null, reason: 'APIFY_TOKEN not configured' };
  }

  try {
    // Dynamic import for ApifyClient (only when needed)
    const { ApifyClient } = await import('apify-client');
    const client = new ApifyClient({ token: APIFY_TOKEN });

    const input = {
      start_urls: [{ url: url }],
      max_depth: 1
    };

    const run = await client.actor('pintostudio/aliexpress-product-search').call(input);
    const { items } = await client.dataset(run.defaultDatasetId).listItems();

    if (!items || items.length === 0) {
      return { success: false, price: null, reason: 'No product data found' };
    }

    // Get first product from results
    const product = items[0]?.data?.content?.[0] || items[0]?.data;
    
    if (!product) {
      return { success: false, price: null, reason: 'Product data not found' };
    }

    const rawPrice = product.prices?.salePrice?.formattedPrice || product.prices?.originalPrice?.formattedPrice || null;
    const priceAmount = rawPrice ? parseFloat(rawPrice.replace(/[^\d.]/g, '')) : null;
    const discountPercent = product.prices?.salePrice?.discount || null;
    
    // Calculate original price if discount exists
    let originalPrice = null;
    if (discountPercent && priceAmount) {
      originalPrice = priceAmount / (1 - discountPercent / 100);
    }

    return {
      success: true,
      price: priceAmount,
      originalPrice: originalPrice,
      discount_percent: discountPercent
    };
  } catch (error) {
    console.error('AliExpress price scraping error:', error.message);
    return { success: false, price: null, reason: error.message };
  }
}

/**
 * Scrape current price from eBay product URL
 */
export async function scrapeEbayPrice(url, config) {
  const { SCRAPINGDOG_API_KEY } = config;
  
  const params = new URLSearchParams({
    api_key: SCRAPINGDOG_API_KEY,
    url: url,
    html: 'false'
  });

  const response = await fetch(
    `https://api.scrapingdog.com/ebay?${params.toString()}`,
    {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(30000)
    }
  );

  if (!response.ok) {
    throw new Error(`eBay API error: ${response.status}`);
  }

  const data = await response.json();
  const product = data.product || data;

  if (!product || !product.price) {
    return { success: false, price: null };
  }

  const rawPrice = product.price || null;
  const priceAmount = rawPrice ? parseFloat(rawPrice.replace(/[^\d.]/g, "")) : null;
  const discount = product.discount || null;
  let discountPercent = null;
  
  if (discount) {
    const match = discount.match(/(\d+)/);
    if (match) discountPercent = parseInt(match[1], 10);
  }

  return {
    success: true,
    price: priceAmount,
    original_price: null,
    discount_percent: discountPercent
  };
}

/**
 * Scrape current price from FNAC product URL
 */
export async function scrapeFnacPrice(url, config) {
  const { APIFY_TOKEN } = config;
  
  if (!APIFY_TOKEN) {
    return { success: false, price: null, reason: 'APIFY_TOKEN not configured' };
  }

  try {
    // Dynamic import for ApifyClient (only when needed)
    const { ApifyClient } = await import('apify-client');
    const client = new ApifyClient({ token: APIFY_TOKEN });

    const input = {
      start_urls: [{ url: url }],
      max_depth: 1
    };

    const run = await client.actor('fayoussef~fnac-data-scraping').call(input);
    const { items } = await client.dataset(run.defaultDatasetId).listItems();

    if (!items || items.length === 0) {
      return { success: false, price: null, reason: 'No product data found' };
    }

    // Get first product from results
    const product = items[0]?.data || items[0];
    
    if (!product) {
      return { success: false, price: null, reason: 'Product data not found' };
    }

    const rawPrice = product.price_product_discount || product.price_product || null;
    const priceAmount = rawPrice ? parseFloat(rawPrice) : null;
    
    let discountPercent = null;
    let originalPrice = null;
    
    if (product.price_product_discount && product.price_product) {
      const original = parseFloat(product.price_product);
      const discounted = parseFloat(product.price_product_discount);
      discountPercent = Math.round(((original - discounted) / original) * 100);
      originalPrice = original;
    }

    return {
      success: true,
      price: priceAmount,
      originalPrice: originalPrice,
      discount_percent: discountPercent
    };
  } catch (error) {
    console.error('FNAC price scraping error:', error.message);
    return { success: false, price: null, reason: error.message };
  }
}

/**
 * Scrape current price from Interdiscount product URL
 */
export async function scrapeInterdiscountPrice(url, config) {
  // Dynamic import for Puppeteer (only when needed)
  const puppeteer = await import('puppeteer-extra');
  const StealthPlugin = (await import('puppeteer-extra-plugin-stealth')).default;
  
  // Use stealth plugin to avoid detection
  puppeteer.default.use(StealthPlugin());
  
  const browser = await puppeteer.default.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--disable-gpu',
      '--window-size=1920x1080'
    ]
  });

  try {
    const page = await browser.newPage();
    
    // Set user agent to look like a real browser
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    
    console.log(`🔍 Navigating to Interdiscount product page: ${url}`);
    
    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // Extract price from product page
    const productData = await page.evaluate(() => {
      // Try multiple selectors for price
      const priceElement = document.querySelector(
        '.price, .product-price, [class*="price"], [data-testid*="price"], .price-current, .price-value, .price-amount'
      );
      const priceText = priceElement?.textContent?.trim() || '';
      
      // Extract price (handle Swiss format: CHF 99.90 or 99.90 CHF)
      const priceMatch = priceText.match(/[\d,.'\s]+/);
      let price = null;
      if (priceMatch) {
        price = parseFloat(priceMatch[0].replace(/['\s]/g, '').replace(',', '.'));
      }
      
      // Try multiple selectors for original price (for discount calculation)
      const originalPriceElement = document.querySelector(
        '.price-original, .price-old, [class*="original"], [class*="old-price"], .price-before, .price-was'
      );
      const originalPriceText = originalPriceElement?.textContent?.trim() || '';
      let originalPrice = null;
      if (originalPriceText) {
        const originalPriceMatch = originalPriceText.match(/[\d,.'\s]+/);
        if (originalPriceMatch) {
          originalPrice = parseFloat(originalPriceMatch[0].replace(/['\s]/g, '').replace(',', '.'));
        }
      }
      
      // Calculate discount if both prices exist
      let discountPercent = null;
      if (originalPrice && price && originalPrice > price) {
        discountPercent = Math.round(((originalPrice - price) / originalPrice) * 100);
      }
      
      return {
        price,
        originalPrice,
        discountPercent
      };
    });

    await browser.close();
    
    if (!productData.price) {
      return { success: false, price: null, reason: 'Price not found on page' };
    }
    
    return {
      success: true,
      price: productData.price,
      originalPrice: productData.originalPrice,
      discount_percent: productData.discountPercent
    };
    
  } catch (error) {
    await browser.close();
    console.error('❌ Interdiscount price scraping error:', error.message);
    return { success: false, price: null, reason: error.message };
  }
}

/**
 * Unified price scraper that routes to the correct platform scraper
 */
export async function scrapePriceByPlatform(platformName, url, productId, config) {
  const platform = platformName.toLowerCase();
  
  try {
    switch (platform) {
      case 'amazon':
        return await scrapeAmazonPrice(url, config);
      case 'aliexpress':
      case 'alibaba':
        return await scrapeAliExpressPrice(url, config);
      case 'ebay':
        return await scrapeEbayPrice(url, config);
      case 'fnac':
        return await scrapeFnacPrice(url, config);
      case 'interdiscount':
        return await scrapeInterdiscountPrice(url, config);
      default:
        // Fallback to Amazon if platform not recognized
        if (config.SCRAPINGDOG_API_KEY) {
          return await scrapeAmazonPrice(url, config);
        }
        return { success: false, price: null, reason: `Unsupported platform: ${platformName}` };
    }
  } catch (error) {
    console.error(`Error scraping price from ${platformName}:`, error.message);
    return { success: false, price: null, reason: error.message };
  }
}

