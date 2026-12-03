const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // Scroll to #process
  await page.locator('#process').scrollIntoViewIfNeeded();

  // Click on Stage 3 (Sublimation Printing)
  const printingCard = page.locator('[data-card][data-index="2"]');
  await printingCard.click();
  await page.waitForTimeout(1000);

  // Check the state of stage 3 video
  const state1 = await page.evaluate(() => {
    const v = document.querySelectorAll('section#process video')[2];
    return {
      src: v.src,
      currentSrc: v.currentSrc,
      paused: v.paused,
      currentTime: v.currentTime,
      duration: v.duration,
      readyState: v.readyState,
      videoWidth: v.videoWidth,
      videoHeight: v.videoHeight
    };
  });
  console.log('Stage 3 video state right after click:', state1);

  // Wait 3 seconds and check again
  await page.waitForTimeout(3000);
  const state2 = await page.evaluate(() => {
    const v = document.querySelectorAll('section#process video')[2];
    return {
      paused: v.paused,
      currentTime: v.currentTime,
      ended: v.ended
    };
  });
  console.log('Stage 3 video state after 3 seconds:', state2);

  await browser.close();
})();
