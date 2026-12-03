const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  
  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  // 1. Desktop Test (1440x950)
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 950 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Scroll to CTA section
  const cta = page.locator('#cta');
  await cta.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'home_cta_desktop.png'),
    fullPage: false
  });
  console.log('Saved home_cta_desktop.png');
  await page.close();

  // 2. Mobile Test (390x844 iPhone Viewport)
  const mobilePage = await browser.newPage({ 
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });

  await mobilePage.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2000);

  const mobileCta = mobilePage.locator('#cta');
  await mobileCta.scrollIntoViewIfNeeded();
  await mobilePage.waitForTimeout(1000);

  await mobilePage.screenshot({ 
    path: path.join(artifactDir, 'home_cta_mobile.png'),
    fullPage: false
  });
  console.log('Saved home_cta_mobile.png');

  await mobilePage.close();
  await browser.close();
  console.log('All tests done!');
})();
