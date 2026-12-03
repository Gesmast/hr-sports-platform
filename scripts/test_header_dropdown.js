const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const artifactDir = 'C:\\Users\\Shahmeer Adnan\\.gemini\\antigravity\\brain\\abb5af07-6423-4df0-96ef-f7bbc15d7d5f';
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Hover over 'About' in header
  const aboutLink = page.locator('nav a:has-text("About")');
  await aboutLink.hover();
  await page.waitForTimeout(1000);

  await page.screenshot({ 
    path: path.join(artifactDir, 'header_about_dropdown_desktop.png'),
    fullPage: false 
  });
  console.log('Saved header_about_dropdown_desktop.png');

  await browser.close();
})();
