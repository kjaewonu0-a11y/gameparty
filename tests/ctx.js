// DOM 없이 엔진·게임 규칙을 불러오는 테스트용 컨텍스트
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');
module.exports = function load(files = ['engine.js', 'yacht.js']) {
  const store = {};
  const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, crypto: globalThis.crypto, TextEncoder, TextDecoder, URLSearchParams,
    window: {}, location: { search: '?turbo' }, IMG: {}, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v },
    document: { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, body: { appendChild() {} } }, navigator: {}, innerWidth: 800, innerHeight: 400 };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f });
  vm.runInContext('Save.load(); this.X = { GAMES, RNG, Save, Match, fill, josa, yScore, yCounts, yTotal, yUpper, yPlan, YM, Y_CATS, yDxmPlan: typeof yDxmPlan !== "undefined" ? yDxmPlan : null };', ctx);
  return ctx.X;
};
