const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 860 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  await page.screenshot({
    path: path.join(artifactDir, 'hero_enlarged_centered_leftward.png'),
    clip: { x: 0, y: 0, width: 1440, height: 860 }
  });
  console.log('Saved hero_enlarged_centered_leftward.png');

  // Test video 2 switch
  const btn2 = page.locator('button[title="Video 2"]');
  if (await btn2.count() > 0) {
    await btn2.click();
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(artifactDir, 'hero_video_2_playing.png'),
      clip: { x: 0, y: 0, width: 1440, height: 860 }
    });
    console.log('Saved hero_video_2_playing.png');
  }

  // Test video 3 switch
  const btn3 = page.locator('button[title="Video 3"]');
  if (await btn3.count() > 0) {
    await btn3.click();
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(artifactDir, 'hero_video_3_playing.png'),
      clip: { x: 0, y: 0, width: 1440, height: 860 }
    });
    console.log('Saved hero_video_3_playing.png');
  }

  await browser.close();
  console.log('All done!');
})();
