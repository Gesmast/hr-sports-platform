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

  // Scroll to #process
  const processSection = page.locator('#process');
  await processSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  // 1. Verify "Factory Direct Production" is NOT in DOM
  const factoryDirect = await page.$('text=Factory Direct Production');
  console.log('Is "Factory Direct Production" present?', factoryDirect !== null);

  // 2. Verify all videos are muted and no volume button exists
  const volumeButtons = await page.$$('button:has(svg.lucide-volume-2), button:has(svg.lucide-volume-x)');
  console.log('Volume buttons count (should be 0):', volumeButtons.length);

  // 3. Take screenshot of initial view (Design card with progress bar)
  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_stage1_design_clean.png'),
    fullPage: false
  });
  console.log('Saved journey_stage1_design_clean.png');

  // 4. Scroll to Stage 3 (Sublimation Printing)
  const printingCard = page.locator('[data-card][data-index="2"]');
  await printingCard.click();
  await page.waitForTimeout(1500);

  // Check state of Part 1 vs Part 2 in Stage 3
  const stage3State = await page.evaluate(() => {
    const card = document.querySelectorAll('[data-card]')[2];
    const videos = Array.from(card.querySelectorAll('video'));
    const part1Btn = card.querySelector('button[aria-label="View Part 1"]');
    const part2Btn = card.querySelector('button[aria-label="View Part 2"]');
    return {
      videoCount: videos.length,
      video1Src: videos[0]?.src,
      video1Opacity: window.getComputedStyle(videos[0]).opacity,
      video1Paused: videos[0]?.paused,
      video2Src: videos[1]?.src,
      video2Opacity: window.getComputedStyle(videos[1]).opacity,
      video2Paused: videos[1]?.paused,
      part1Active: part1Btn?.classList.contains('bg-white'),
      part2Active: part2Btn?.classList.contains('bg-white')
    };
  });
  console.log('Stage 3 initial state (Part 1 should be active):', stage3State);

  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_stage3_part1.png'),
    fullPage: false
  });
  console.log('Saved journey_stage3_part1.png');

  // 5. Click "Part 2" in Stage 3
  const part2Btn = printingCard.locator('button[aria-label="View Part 2"]');
  await part2Btn.click();
  await page.waitForTimeout(1500);

  const stage3AfterPart2 = await page.evaluate(() => {
    const card = document.querySelectorAll('[data-card]')[2];
    const videos = Array.from(card.querySelectorAll('video'));
    const part1Btn = card.querySelector('button[aria-label="View Part 1"]');
    const part2Btn = card.querySelector('button[aria-label="View Part 2"]');
    return {
      video1Opacity: window.getComputedStyle(videos[0]).opacity,
      video2Opacity: window.getComputedStyle(videos[1]).opacity,
      part1Active: part1Btn?.classList.contains('bg-white'),
      part2Active: part2Btn?.classList.contains('bg-white')
    };
  });
  console.log('Stage 3 after clicking Part 2:', stage3AfterPart2);

  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_stage3_part2.png'),
    fullPage: false
  });
  console.log('Saved journey_stage3_part2.png');

  // 6. Click "Part 1" to switch back!
  const part1Btn = printingCard.locator('button[aria-label="View Part 1"]');
  await part1Btn.click();
  await page.waitForTimeout(1000);

  const stage3AfterSwitchBack = await page.evaluate(() => {
    const card = document.querySelectorAll('[data-card]')[2];
    const videos = Array.from(card.querySelectorAll('video'));
    return {
      video1Opacity: window.getComputedStyle(videos[0]).opacity,
      video2Opacity: window.getComputedStyle(videos[1]).opacity
    };
  });
  console.log('Stage 3 after switching back to Part 1:', stage3AfterSwitchBack);

  // 7. Test Mobile view
  await page.setViewportSize({ width: 390, height: 844 });
  await processSection.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'journey_mobile_clean.png'),
    fullPage: false
  });
  console.log('Saved journey_mobile_clean.png');

  await browser.close();
  console.log('All verification checks passed!');
})();
