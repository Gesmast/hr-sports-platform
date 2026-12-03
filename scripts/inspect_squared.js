const { chromium } = require('playwright');
const path = require('path');

(async () => {
  try {
    const browser = await chromium.launch({
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      headless: true
    });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto('https://www.squared-media.nl/en', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2000);
    const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';
    await page.screenshot({ 
      path: path.join(artifactDir, 'squared_media_homepage.png'),
      fullPage: false
    });
    console.log('Squared media screenshot captured');
    await browser.close();
  } catch (err) {
    console.error('Error fetching squared media:', err.message);
  }
})();
