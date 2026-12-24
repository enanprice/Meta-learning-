// Draws the TikTok picture. Run: node make.cjs
const { chromium } = require('playwright'), fs = require('fs');
const art = (bg, ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080"><defs><radialGradient id="g" cy=".46" r=".56"><stop offset=".35" stop-color="${bg}"/><stop offset="1" stop-color="#0d1110"/></radialGradient></defs><rect width="1080" height="1080" fill="url(#g)"/>
<g transform="translate(540 596) rotate(-7) scale(1.38) translate(-540 -540)" stroke="${ink}" stroke-width="30" stroke-linejoin="round" stroke-linecap="round">
<path d="M428 770C428 690 276 610 276 440C276 290 394 180 540 180S804 290 804 440C804 610 652 690 652 770Z" fill="#e9b850"/>
<path d="M350 330C376 284 416 256 466 242" fill="none" stroke="#f8dfa0" stroke-width="34"/>
<path d="M436 770H644V868C644 904 618 926 586 926H494C462 926 436 904 436 868Z" fill="#d9d2c0"/><path d="M440 846H640" fill="none" stroke-width="24"/>
<circle cx="436" cy="486" r="102" fill="#f6f1e4" stroke-width="24"/><circle cx="644" cy="486" r="102" fill="#f6f1e4" stroke-width="24"/>
<g fill="${ink}" stroke="none"><circle cx="482" cy="498" r="52"/><circle cx="690" cy="498" r="52"/></g><g fill="#fff" stroke="none"><circle cx="500" cy="476" r="16"/><circle cx="708" cy="476" r="16"/></g>
<path d="M340 364L502 376M584 348L732 318" fill="none" stroke-width="30"/>
<path d="M500 662Q546 648 588 668" fill="none" stroke-width="24"/></g></svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  const svg = art('#2c6a4e', '#0d1110'); fs.writeFileSync('tiktok-pfp.svg', svg);
  await p.setContent(`<style>*{margin:0}svg{display:block}</style>${svg}`); await p.screenshot({ path: 'tiktok-pfp.png' });
  const r = (s, z) => `<div style="width:${z}px;height:${z}px;border-radius:50%;overflow:hidden">${s}</div>`, row = s => [300, 110, 56, 32].map(z => r(s, z)).join('');
  await p.setViewportSize({ width: 760, height: 720 }); await p.setContent(`<style>*{margin:0}.r{display:flex;gap:36px;align-items:center;padding:30px}</style><div class=r style="background:#fff">${row(svg)}</div><div class=r style="background:#000">${row(svg)}</div>`); await p.screenshot({ path: process.argv[2] || '/tmp/pfp-sizes.png' }); await b.close();
})();
