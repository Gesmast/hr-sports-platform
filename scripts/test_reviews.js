const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  
  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 950 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Scroll to reviews section (h2 containing "What clients say")
  const reviewsHeading = page.locator('h2:has-text("What clients say.")');
  await reviewsHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'reviews_desktop_initial.png'),
    fullPage: false
  });
  console.log('Saved reviews_desktop_initial.png');

  // Click Next button
  const nextBtn = page.locator('button:has-text("Next")');
  await nextBtn.click();
  await page.waitForTimeout(800);

  await page.screenshot({ 
    path: path.join(artifactDir, 'reviews_desktop_next.png'),
    fullPage: false
  });
  console.log('Saved reviews_desktop_next.png');

  // Test Mobile View
  await page.setViewportSize({ width: 390, height: 844 });
  await reviewsHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'reviews_mobile.png'),
    fullPage: false
  });
  console.log('Saved reviews_mobile.png');

  await browser.close();
  console.log('All tests done!');
})();
