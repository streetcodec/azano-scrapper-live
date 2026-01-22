import { createClient } from "@supabase/supabase-js";
import { SCRAPINGDOG_API_KEY, ZIP_CODE, SUPABASE_URL, SUPABASE_KEY, APIFY_TOKEN, STPOS, FCID } from "./config.js";
import { scrapePriceByPlatform } from "./platforms.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/**
 * Scheduled Price Sync
 * Runs every 4-5 days to update product prices
 * Deploy this on Render with a cron job
 */
async function syncPrices() {
  try {
    console.log('🔄 Starting price sync...');

    // Fetch dynamic interval from system_settings
    let intervalDays = 5; // Default fallback
    try {
      const { data: settings } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'scraper_interval_days')
        .single();

      if (settings && settings.value) {
        intervalDays = parseInt(settings.value, 10) || 5;
        console.log(`⚙️ Using configured interval: ${intervalDays} days`);
      }
    } catch (err) {
      console.warn('⚠️ Could not fetch scraper_interval_days, using default (5 days)');
    }

    // Get products needing sync (not synced in last X days)
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - intervalDays);

    const { data: offers, error } = await supabase
      .from('product_offer')
      .select(`
        id,
        product_id,
        platform_id,
        platform_product_id,
        affiliate_url,
        price,
        last_scraped_at,
        is_active,
        platform:platform(name)
      `)
      .eq('is_active', true)
      .or(`last_scraped_at.is.null,last_scraped_at.lt.${cutoffDate.toISOString()}`)
      .limit(50); // Process 50 at a time to be gentle

    if (error) {
      throw error;
    }

    if (!offers || offers.length === 0) {
      console.log('✅ No products need price sync');
      return;
    }

    console.log(`📦 Found ${offers.length} products to sync`);

    let successCount = 0;
    let failCount = 0;

    for (const offer of offers) {
      try {
        // Rate limiting: wait 1 second between requests
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Scrape current price based on platform
        const platformName = offer.platform?.name || 'Amazon';
        const config = {
          SCRAPINGDOG_API_KEY,
          ZIP_CODE,
          APIFY_TOKEN,
          STPOS,
          FCID
        };
        const result = await scrapePriceByPlatform(platformName, offer.affiliate_url, offer.platform_product_id, config);

        if (result.success && result.price !== null) {
          // Update offer
          // Use discount_percent from result if available, otherwise calculate
          const discountPercent = result.discount_percent !== null && result.discount_percent !== undefined
            ? result.discount_percent
            : (result.originalPrice && result.price < result.originalPrice
              ? ((result.originalPrice - result.price) / result.originalPrice * 100).toFixed(2)
              : null);

          const { error: updateError } = await supabase
            .from('product_offer')
            .update({
              price: result.price,
              original_price: result.originalPrice,
              discount_percent: discountPercent ? parseFloat(discountPercent) : null,
              last_scraped_at: new Date().toISOString(),
              last_seen_at: new Date().toISOString(),
              scrape_fail_count: 0,
              updated_at: new Date().toISOString()
            })
            .eq('id', offer.id);

          if (updateError) {
            throw updateError;
          }

          successCount++;
          console.log(`✅ Updated price for product ${offer.product_id}: $${result.price}`);
        } else {
          // Increment fail count
          await supabase
            .from('product_offer')
            .update({
              scrape_fail_count: (offer.scrape_fail_count || 0) + 1,
              last_scraped_at: new Date().toISOString()
            })
            .eq('id', offer.id);

          failCount++;
          console.log(`⚠️ Failed to scrape price for product ${offer.product_id}`);
        }

      } catch (error) {
        console.error(`❌ Error syncing offer ${offer.id}:`, error.message);
        failCount++;

        // Increment fail count
        await supabase
          .from('product_offer')
          .update({
            scrape_fail_count: (offer.scrape_fail_count || 0) + 1
          })
          .eq('id', offer.id);
      }
    }

    console.log(`\n✅ Price sync completed:`);
    console.log(`   Success: ${successCount}`);
    console.log(`   Failed: ${failCount}`);

    // Mark inactive offers (older than 30 days)
    await markInactiveOffers();

  } catch (error) {
    console.error('❌ Fatal error in price sync:', error);
    process.exit(1);
  }
}

// scrapeProductPrice function removed - now using scrapePriceByPlatform from platforms.js

/**
 * Mark inactive offers (not seen in 30 days)
 */
async function markInactiveOffers() {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { error } = await supabase
      .from('product_offer')
      .update({ is_active: false })
      .eq('is_active', true)
      .lt('last_seen_at', thirtyDaysAgo.toISOString());

    if (error) {
      throw error;
    }

    console.log('✅ Marked inactive offers');
  } catch (error) {
    console.error('Error marking inactive offers:', error);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  syncPrices()
    .then(() => {
      console.log('✅ Sync completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Sync failed:', error);
      process.exit(1);
    });
}

export { syncPrices };

