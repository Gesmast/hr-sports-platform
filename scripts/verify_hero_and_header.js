const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2
  });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  // 1. Screenshot top hero section (Squared Media Style)
  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';
  
  await page.waitForTimeout(1000);
  await page.screenshot({
    path: path.join(artifactDir, 'hero_squared_media_style.png'),
    clip: { x: 0, y: 0, width: 1440, height: 860 }
  });
  console.log('Saved hero_squared_media_style.png');

  // 2. Test clicking video switcher (02)
  console.log('Testing video switcher 02...');
  const btn02 = page.locator('button:has-text("02")');
  if (await btn02.count() > 0) {
    await btn02.click();
    await page.waitForTimeout(800);
    await page.screenshot({
      path: path.join(artifactDir, 'hero_video_card_02.png'),
      clip: { x: 700, y: 80, width: 700, height: 700 }
    });
    console.log('Saved hero_video_card_02.png');
  }

  // 3. Test clicking pause button
  console.log('Testing play/pause button...');
  const playPauseBtn = page.locator('button[aria-label="Pause video"], button[title="Pause video"]');
  if (await playPauseBtn.count() > 0) {
    await playPauseBtn.click();
    await page.waitForTimeout(400);
  }

  // 4. Scroll down to test frosted pill bar (NOT black, overhanging logo)
  console.log('Scrolling down to test floating header...');
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(600);

  await page.screenshot({
    path: path.join(artifactDir, 'scrolled_frosted_pill_header.png'),
    clip: { x: 0, y: 0, width: 1440, height: 350 }
  });
  console.log('Saved scrolled_frosted_pill_header.png');

  // 5. Hover over Contact dropdown while scrolled
  console.log('Testing contact dropdown on frosted header...');
  const contactLink = page.locator('header a:has-text("Contact")').first();
  await contactLink.hover();
  await page.waitForTimeout(500);

  await page.screenshot({
    path: path.join(artifactDir, 'contact_dropdown_scrolled_frosted.png'),
    clip: { x: 0, y: 0, width: 1440, height: 550 }
  });
  console.log('Saved contact_dropdown_scrolled_frosted.png');

  // 6. Hover over Apparel dropdown
  console.log('Testing apparel dropdown on frosted header...');
  const apparelLink = page.locator('header a:has-text("Apparel")').first();
  await apparelLink.hover();
  await page.waitForTimeout(500);

  await page.screenshot({
    path: path.join(artifactDir, 'apparel_dropdown_scrolled_frosted.png'),
    clip: { x: 0, y: 0, width: 1440, height: 550 }
  });
  console.log('Saved apparel_dropdown_scrolled_frosted.png');

  await browser.close();
  console.log('Verification finished successfully!');
})();
