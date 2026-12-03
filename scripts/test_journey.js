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

  const processSection = page.locator('#process');
  await processSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);

  // Initial desktop view: Card 1, Card 2, and Card 3 peeking in
  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_desktop_initial.png'),
    fullPage: false
  });
  console.log('Saved journey_desktop_initial.png');

  // Click next arrow on desktop
  const nextBtn = page.locator('button[aria-label="Next garment production step"]');
  await nextBtn.click();
  await page.waitForTimeout(1500);

  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_desktop_scrolled.png'),
    fullPage: false
  });
  console.log('Saved journey_desktop_scrolled.png');

  await page.close();

  // 2. Mobile Test (390x844 iPhone Viewport)
  const mobilePage = await browser.newPage({ 
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });

  await mobilePage.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2000);

  const mobileProcess = mobilePage.locator('#process');
  await mobileProcess.scrollIntoViewIfNeeded();
  await mobilePage.waitForTimeout(1500);

  await mobilePage.screenshot({ 
    path: path.join(artifactDir, 'journey_mobile_initial.png'),
    fullPage: false
  });
  console.log('Saved journey_mobile_initial.png');

  // Click next arrow on mobile
  const mobileNextBtn = mobilePage.locator('button[aria-label="Next step"]');
  await mobileNextBtn.click();
  await mobilePage.waitForTimeout(1500);

  await mobilePage.screenshot({ 
    path: path.join(artifactDir, 'journey_mobile_scrolled.png'),
    fullPage: false
  });
  console.log('Saved journey_mobile_scrolled.png');

  await mobilePage.close();
  await browser.close();
  console.log('All tests done!');
})();
