/**
 * Scraper Live - 24/7 Price Monitoring Service
 * 
 * deployed on Render
 * Runs continuously and checks for outdated prices
 */

import { syncPrices } from './sync-prices.js';

// Configuration
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Check every 1 hour (can be adjusted)
const INITIAL_DELAY_MS = 5000; // Start after 5 seconds

console.log('🚀 Scraper Live Service Starting...');
console.log(`⏰ Check Interval: ${CHECK_INTERVAL_MS / 1000 / 60} minutes`);

async function runLoop() {
  while (true) {
    try {
      console.log(`\n🕒 Running sync cycle at ${new Date().toISOString()}`);
      await syncPrices();
      console.log(`💤 Sleeping for ${CHECK_INTERVAL_MS / 1000 / 60} minutes...`);
    } catch (error) {
      console.error('❌ Critical error in sync loop:', error);
      // Wait a bit before retrying to avoid rapid failures
      console.log('💤 Sleeping for 5 minutes after error...');
      await new Promise(resolve => setTimeout(resolve, 5 * 60 * 1000));
    }

    // Wait for next interval
    await new Promise(resolve => setTimeout(resolve, CHECK_INTERVAL_MS));
  }
}

// Start the loop
setTimeout(runLoop, INITIAL_DELAY_MS);

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received. Shutting down...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received. Shutting down...');
  process.exit(0);
});
