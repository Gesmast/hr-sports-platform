const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  const page = await browser.newPage();

  // Test direct video URL
  await page.goto('http://localhost:3000/process-videos/printing-1.mp4');
  await page.waitForTimeout(1000);

  const videoInfo = await page.evaluate(() => {
    const v = document.querySelector('video');
    if (!v) return { error: 'No video element found in browser standalone player' };
    return {
      src: v.src,
      currentSrc: v.currentSrc,
      networkState: v.networkState,
      readyState: v.readyState,
      duration: v.duration,
      videoWidth: v.videoWidth,
      videoHeight: v.videoHeight,
      paused: v.paused,
      error: v.error ? { code: v.error.code, message: v.error.message } : null
    };
  });
  console.log('Direct video info:', JSON.stringify(videoInfo, null, 2));

  // Now test in the actual page context
  await page.goto('http://localhost:3000');
  await page.waitForTimeout(2000);

  const cardInfo = await page.evaluate(async () => {
    // Find Stage 03 video element
    const videos = Array.from(document.querySelectorAll('section#process video'));
    const results = [];
    for (let i = 0; i < videos.length; i++) {
      const v = videos[i];
      let playError = null;
      try {
        await v.play();
      } catch (e) {
        playError = e.message;
      }
      results.push({
        index: i,
        src: v.src,
        paused: v.paused,
        currentTime: v.currentTime,
        duration: v.duration,
        readyState: v.readyState,
        videoWidth: v.videoWidth,
        videoHeight: v.videoHeight,
        playError,
        error: v.error ? { code: v.error.code, message: v.error.message } : null
      });
    }
    return results;
  });

  console.log('Page videos info:', JSON.stringify(cardInfo, null, 2));

  await browser.close();
})();
