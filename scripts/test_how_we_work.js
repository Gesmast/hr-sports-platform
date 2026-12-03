const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  
  // 1. Desktop Test (1440x950)
  const page = await browser.newPage({ 
    viewport: { width: 1440, height: 950 },
    deviceScaleFactor: 2
  });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';

  // Scroll to How We Work section
  await page.evaluate(() => {
    const el = document.getElementById('process');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await page.waitForTimeout(2000);

  // Take screenshot of Step 1: Design (with new design video)
  await page.screenshot({ 
    path: path.join(artifactDir, 'how_we_work_industrial_design_step1.png'),
    fullPage: false
  });
  console.log('Saved how_we_work_industrial_design_step1.png');

  // Click on "03 // PRINTING" tab to verify dual story bars and spec matrix
  const printingTab = await page.locator('button:has-text("PRINTING")').first();
  await printingTab.click();
  await page.waitForTimeout(2000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'how_we_work_industrial_printing_step3.png'),
    fullPage: false
  });
  console.log('Saved how_we_work_industrial_printing_step3.png');

  // Click on "02 // HAND CUTTING"
  const cuttingTab = await page.locator('button:has-text("HAND CUTTING")').first();
  await cuttingTab.click();
  await page.waitForTimeout(2000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'how_we_work_industrial_cutting_step2.png'),
    fullPage: false
  });
  console.log('Saved how_we_work_industrial_cutting_step2.png');

  // Verify that "Why Brands Choose HR Sports" is completely gone
  const whyChooseSection = await page.$('text=Why Brands Choose HR Sports');
  console.log('Why Brands Choose HR Sports exists in DOM?', whyChooseSection !== null);

  await page.close();

  // 2. Mobile Test (390x844 iPhone Viewport)
  const mobilePage = await browser.newPage({ 
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2
  });

  await mobilePage.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForTimeout(2000);

  await mobilePage.evaluate(() => {
    const el = document.getElementById('process');
    if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  });
  await mobilePage.waitForTimeout(2000);

  await mobilePage.screenshot({ 
    path: path.join(artifactDir, 'how_we_work_industrial_mobile.png'),
    fullPage: false
  });
  console.log('Saved how_we_work_industrial_mobile.png');

  await mobilePage.close();
  await browser.close();
  console.log('All tests completed successfully!');
})();
