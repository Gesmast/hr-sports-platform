const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  // 1. Capture clean Hero section
  await page.screenshot({
    path: path.join(artifactDir, 'hero_minimalist_squared_media.png'),
    clip: { x: 0, y: 0, width: 1440, height: 860 }
  });
  console.log('Saved hero_minimalist_squared_media.png');

  // 2. Wait 2 seconds to capture bar loader filling up
  await page.waitForTimeout(2000);
  await page.screenshot({
    path: path.join(artifactDir, 'hero_progress_bar_filling.png'),
    clip: { x: 750, y: 60, width: 650, height: 750 }
  });
  console.log('Saved hero_progress_bar_filling.png');

  // 3. Click bar 2 to switch video
  const barButtons = page.locator('button[title="Video 2"]');
  if (await barButtons.count() > 0) {
    await barButtons.click();
    await page.waitForTimeout(1000);
    await page.screenshot({
      path: path.join(artifactDir, 'hero_video_switched_to_bar2.png'),
      clip: { x: 750, y: 60, width: 650, height: 750 }
    });
    console.log('Saved hero_video_switched_to_bar2.png');
  }

  await browser.close();
  console.log('Done!');
})();
