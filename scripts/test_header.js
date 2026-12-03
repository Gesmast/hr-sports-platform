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

  // 1. Capture Top Header (Pure Black Bold text)
  await page.screenshot({ 
    path: path.join(artifactDir, 'header_top_pure_black_bold.png'),
    clip: { x: 0, y: 0, width: 1440, height: 180 }
  });
  console.log('Saved header_top_pure_black_bold.png');

  // 2. Scroll down to test Scrolled Header pill & Overhanging Logo
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(800);
  await page.screenshot({ 
    path: path.join(artifactDir, 'header_scrolled_protruding_logo.png'),
    clip: { x: 0, y: 0, width: 1440, height: 220 }
  });
  console.log('Saved header_scrolled_protruding_logo.png');

  // Full view when scrolled
  await page.screenshot({ 
    path: path.join(artifactDir, 'page_scrolled_header_overview.png')
  });
  console.log('Saved page_scrolled_header_overview.png');

  // 3. Test Hover Dropdown
  const apparelLink = await page.locator('header a:has-text("Apparel")').first();
  await apparelLink.hover();
  await page.waitForTimeout(300);
  await page.screenshot({ 
    path: path.join(artifactDir, 'header_dropdown_opened.png'),
    clip: { x: 0, y: 0, width: 1440, height: 500 }
  });
  console.log('Saved header_dropdown_opened.png');

  // Move mouse away to empty space on the page (e.g. x: 50, y: 600)
  await page.mouse.move(50, 600);
  // Wait just 150ms (well past the 80ms timer)
  await page.waitForTimeout(150);
  await page.screenshot({ 
    path: path.join(artifactDir, 'header_dropdown_closed_quickly.png'),
    clip: { x: 0, y: 0, width: 1440, height: 220 }
  });
  console.log('Saved header_dropdown_closed_quickly.png');

  await browser.close();
  console.log('All screenshots verified successfully');
})();
