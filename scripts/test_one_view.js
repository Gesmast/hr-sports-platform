const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  // Test 1: 1440x900 (standard laptop screen)
  const page1 = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  await page1.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page1.waitForTimeout(1000);
  await page1.screenshot({
    path: path.join(artifactDir, 'hero_one_view_1440x900.png'),
    clip: { x: 0, y: 0, width: 1440, height: 860 }
  });
  console.log('Saved hero_one_view_1440x900.png');
  await page1.close();

  // Test 2: 1366x768 (smaller laptop screen)
  const page2 = await browser.newPage({ viewport: { width: 1366, height: 720 }, deviceScaleFactor: 2 });
  await page2.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page2.waitForTimeout(1000);
  await page2.screenshot({
    path: path.join(artifactDir, 'hero_one_view_1366x768.png'),
    clip: { x: 0, y: 0, width: 1366, height: 720 }
  });
  console.log('Saved hero_one_view_1366x768.png');
  await page2.close();

  await browser.close();
  console.log('Done testing one view layout!');
})();
