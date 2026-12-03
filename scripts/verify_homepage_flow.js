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

  // Scroll down to where TrustedByStrip and the next section meet
  await page.evaluate(() => {
    const el = document.querySelector('section[aria-label="Trusted by companies"]');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await page.waitForTimeout(600);

  await page.screenshot({ 
    path: path.join(artifactDir, 'page_after_removing_styles_section.png'),
    clip: { x: 0, y: 0, width: 1440, height: 750 }
  });
  console.log('Saved page_after_removing_styles_section.png');

  await browser.close();
})();
