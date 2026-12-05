const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ deviceScaleFactor: 2 })).newPage();
  const html = `<body style="margin:0;background:transparent"><div id="art" style="position:relative;width:480px;height:480px">` +
    [0, 1, 2, 3, 4].map((i) => `<img src="file://${OUT}/petal-${i}.png" style="position:absolute;left:${240 - 165}px;top:${240 - 252}px;width:330px;height:262px;transform-origin:165px 252px;transform:rotate(${i * 72}deg) scaleX(.98)">`).join('') +
    `<img src="file://${OUT}/disc.png" style="position:absolute;left:${240 - 92}px;top:${240 - 92}px;width:184px;height:190px"></div></body>`;
  require('fs').writeFileSync(`${OUT}/lambang.html`, html);
  await p.goto(`file://${OUT}/lambang.html`); await p.waitForTimeout(300);
  await p.locator('#art').screenshot({ path: `${OUT}/mark.png`, omitBackground: true });
  await b.close();
})();
