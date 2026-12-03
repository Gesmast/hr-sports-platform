const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ 
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const page = await browser.newPage();
  
  // Also check existing hero videos and temp_video
  const files = [
    'temp_video.mp4',
    'public/hero section videos/hero-video-1.mp4',
    'public/hero section videos/hero-video-2.mp4',
    'public/hero section videos/hero-video-3.mp4'
  ];

  for (const f of files) {
    if (fs.existsSync(f)) {
      const fileUrl = 'file:///' + path.resolve(f).replace(/\\/g, '/');
      await page.goto('about:blank');
      await page.setContent(`<!DOCTYPE html><html><body><video id="v" src="${fileUrl}" muted preload="metadata"></video></body></html>`);
      const dims = await page.evaluate(async () => {
        const v = document.getElementById('v');
        return new Promise(resolve => {
          if (v.readyState >= 1) {
            resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration });
          } else {
            v.onloadedmetadata = () => resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration });
            v.onerror = (e) => resolve({ error: 'error loading' });
            setTimeout(() => resolve({ width: v.videoWidth, height: v.videoHeight, duration: v.duration, timeout: true }), 4000);
          }
        });
      });
      console.log(`File: ${f} -> Dimensions: ${dims.width}x${dims.height}, Aspect Ratio: ${(dims.width/dims.height).toFixed(3)}, Duration: ${dims.duration}s`);
    }
  }

  await browser.close();
})();
