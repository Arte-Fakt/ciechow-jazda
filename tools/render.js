const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const svg = path.resolve(process.argv[2]), png = process.argv[3], scale = +process.argv[4] || 1;
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: scale });
  await p.goto('file://' + svg); const el = await p.$('svg'); await el.screenshot({ path: png });
  await b.close();
})();
