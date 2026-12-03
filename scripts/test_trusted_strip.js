const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  // 1. Scroll slightly so hero bottom & trusted by strip are visible
  await page.evaluate(() => {
    const el = document.querySelector('section[aria-label="Trusted by companies"]');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await page.waitForTimeout(600);

  // Capture full view around the strip
  await page.screenshot({ 
    path: path.join(artifactDir, 'trusted_by_strip_context.png'),
    clip: { x: 0, y: 350, width: 1440, height: 450 }
  });
  console.log('Saved trusted_by_strip_context.png');

  // Capture the strip close-up
  const strip = await page.locator('section[aria-label="Trusted by companies"]');
  await strip.screenshot({
    path: path.join(artifactDir, 'trusted_by_strip_closeup.png')
  });
  console.log('Saved trusted_by_strip_closeup.png');

  await browser.close();
  console.log('Verification finished');
})();
