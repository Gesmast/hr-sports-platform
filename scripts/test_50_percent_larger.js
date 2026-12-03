const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  await page.screenshot({
    path: path.join(artifactDir, 'hero_50_percent_larger_video.png'),
    clip: { x: 0, y: 0, width: 1440, height: 960 }
  });
  console.log('Saved hero_50_percent_larger_video.png');

  await browser.close();
})();
