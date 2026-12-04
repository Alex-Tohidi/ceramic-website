const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const B=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const svg=f=>fs.readFileSync(path.join(B,f),'utf8');
// print PDF: 96x61mm, 2 pages
const pages=['card/card-front-print-3mm-bleed.svg','card/card-back-print-3mm-bleed.svg'].map(f=>`<div class="pg">${svg(f).replace(/width="[^"]+" height="[^"]+"/,'width="96mm" height="61mm"')}</div>`).join('');
await p.setContent(`<style>@page{size:96mm 61mm;margin:0}body{margin:0}.pg{width:96mm;height:61mm;page-break-after:always;overflow:hidden}svg{display:block}</style>${pages}`);
await p.pdf({path:path.join(B,'card/business-card-print-3mm-bleed.pdf'),width:'96mm',height:'61mm',printBackground:true,preferCSSPageSize:true});
// card previews
for(const s of ['front','back']){await p.setViewportSize({width:900,height:550});await p.setContent(`<body style="margin:0">${svg('card/card-'+s+'-trim.svg').replace(/width="[^"]+" height="[^"]+"/,'width="900" height="550"')}`);await p.screenshot({path:path.join(B,'card/card-'+s+'-preview.png')});}
// marks transparent
for(const t of ['dark','light']){await p.setViewportSize({width:1024,height:1024});await p.setContent(`<body style="margin:0;background:transparent;display:flex;align-items:center;justify-content:center;height:1024px">${svg('logo/vault-mark-'+t+'.svg').replace('<svg ','<svg height="880" ')}`);await p.screenshot({path:path.join(B,'logo/vault-mark-'+t+'-1024.png'),omitBackground:true});}
// square avatars/favicons on kiln dark
for(const [n,sz,pad] of [['favicon-32',32,0.1],['apple-touch-icon-180',180,0.18],['icon-512',512,0.18],['instagram-avatar-1080',1080,0.24]]){await p.setViewportSize({width:sz,height:sz});const h=Math.round(sz*(1-2*pad));await p.setContent(`<body style="margin:0;background:#12110f;display:flex;align-items:center;justify-content:center;height:${sz}px">${svg('logo/vault-mark-dark.svg').replace('<svg ','<svg height="'+h+'" ')}`);await p.screenshot({path:path.join(B,'logo/'+n+'.png')});}
await b.close()})();
