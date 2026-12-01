'use strict';
/* ============================================================
   Chrome 可执行文件探测 —— 唯一来源
   rng-check / fps-bench / file-check 共用。本机可能只装改名后的
   「Chrome.app」，标准安装是「Google Chrome.app」；历史上两处
   硬编码只认其中一种，换机器就 spawn 失败。CHROME 环境变量优先。
   ============================================================ */
const fs = require('fs');

const CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium'
].filter(Boolean);

function chromePath() {
  for (const p of CANDIDATES) {
    try {
      fs.accessSync(p, fs.constants.X_OK);
      return p;
    } catch (e) { /* 试下一个 */ }
  }
  return null;
}

module.exports = { chromePath };
