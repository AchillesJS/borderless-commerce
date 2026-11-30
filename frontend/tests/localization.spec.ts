import {chromium,expect,test,type BrowserContext,type Page} from '@playwright/test';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

async function instrument(context:BrowserContext,viewer=false){
  await context.addInitScript(({viewer})=>{
    const w=window as any;w.__pcs=[];w.__sockets=[];w.__gum=0;w.__speech=[];w.__statuses=[];w.__requests=[];
    const PC=window.RTCPeerConnection;window.RTCPeerConnection=class extends PC{constructor(c?:RTCConfiguration){super(c);w.__pcs.push(this);}};
    const WS=window.WebSocket;window.WebSocket=class extends WS{constructor(url:string|URL,p?:string|string[]){super(url,p);w.__sockets.push(this);this.addEventListener('message',({data})=>{try{const e=JSON.parse(data);if(e.type==='speech' && e.speech_event.status)w.__statuses.push(e.speech_event.status);}catch{}});}send(data:any){if(typeof data==='string'){try{w.__requests.push(JSON.parse(data).type);}catch{}}super.send(data);}};
    const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async constraints=>{w.__gum++;if(viewer)throw Error('Viewer capture forbidden');return gum(constraints);};
    const pending:any[]=[];
    const render=()=>{const text=document.querySelector('[data-testid="subtitles"]')?.textContent;for(let i=pending.length-1;i>=0;i--)if(text===pending[i].translated_text){w.__speech.push({...pending[i],displayed_at:Date.now()});pending.splice(i,1);}};
    new MutationObserver(render).observe(document,{subtree:true,childList:true,characterData:true});
    window.addEventListener('borderless-subtitle',(e:any)=>{pending.push(e.detail);queueMicrotask(render);});
  },{viewer});
}
async function media(page:Page){return page.evaluate(async()=>{
  const pcs:RTCPeerConnection[]=(window as any).__pcs,pc=pcs.find(p=>p.connectionState==='connected');
  const stats=pc?[...(await pc.getStats()).values()]:[],video=stats.find(s=>s.type==='inbound-rtp' && s.kind==='video'),audio=stats.find(s=>s.type==='inbound-rtp' && s.kind==='audio');
  return {pcs:pcs.length,frames:video?.framesDecoded || 0,audio:audio?.bytesReceived || 0,fps:video?.framesPerSecond,width:video?.frameWidth,height:video?.frameHeight,tracks:pc?.getReceivers().map(r=>r.track.id),gum:(window as any).__gum};
});}

test('localized commerce: exact independent prices and simulation with native media and AI',async({request},info)=>{
  test.setTimeout(100000);
  const real=process.env.SPEECH_REAL==='1';
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required',...(real?[`--use-file-for-fake-audio-capture=${process.env.SPEECH_FIXTURE || '/private/tmp/borderless-test-speech.wav'}`]:[])]});
  try{
    const rates=JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-rates.json','utf8'));
    expect((await request.post('/api/imports/exchange-rates',{data:rates})).status()).toBe(200);
    const template=JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json','utf8'))[0];
    const a={...template,id:randomUUID(),localized_names:{'zh-CN':'合成商业测试商品 A','en':'Synthetic commerce item A'},localized_descriptions:{'zh-CN':'仅供测试，非真实商品','en':'Synthetic test product, not real merchandise'}};
    const b={...template,id:randomUUID(),name:'SYNTHETIC ORIGINAL B',currency:'USD',price_minor:1001,localized_names:{'zh-CN':'合成商业测试商品 B'}};
    expect((await request.post('/api/imports/products',{data:[a,b]})).status()).toBe(201);
    const sellerContext=await browser.newContext();await instrument(sellerContext);const seller=await sellerContext.newPage();
    await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();await seller.getByLabel('Select product',{exact:true}).selectOption(a.id);
    await seller.getByRole('button',{name:/Start stream/}).click();await expect(seller.getByTestId('session-status')).toHaveText('live');
    const url=(await seller.getByTestId('join-link').getAttribute('href'))!;
    const contexts=await Promise.all([browser.newContext(),browser.newContext()]);const viewers:Page[]=[];
    for(const c of contexts){await instrument(c,true);const page=await c.newPage();await page.goto(url);await page.getByRole('button',{name:/Join stream/}).click();viewers.push(page);}
    await viewers[0].getByLabel('Subtitle language',{exact:true}).selectOption('zh-CN');
    await viewers[0].getByLabel('Display language',{exact:true}).selectOption('en');
    await viewers[0].getByLabel('Display currency',{exact:true}).selectOption('USD');
    await viewers[1].getByLabel('Display currency',{exact:true}).selectOption('CNY');
    await expect(viewers[0].getByTestId('converted-price')).toHaveText('USD 1.23');
    await expect(viewers[1].getByTestId('original-price')).toHaveText('CNY 12.34');
    await expect(viewers[0].getByTestId('active-product')).toContainText('Synthetic commerce item A');
    await expect(viewers[1].getByTestId('active-product')).toContainText('合成商业测试商品 A');
    await expect(viewers[0].getByTestId('stale-rate')).toBeVisible();
    await expect(viewers[0].getByTestId('rate-source')).toContainText('2026-01-01T00:00:00Z');
    await expect(viewers[0].getByTestId('active-product')).toContainText('SYNTHETIC TEST RATES');
    for(const page of viewers)await expect.poll(async()=>(await media(page)).frames).toBeGreaterThan(5);
    if(real){
      await seller.getByRole('button',{name:/Enable AI translation/}).click();
      await expect.poll(()=>viewers[0].evaluate(()=>(window as any).__speech.length),{timeout:30000}).toBeGreaterThan(0);
      await expect(viewers[0].getByTestId('subtitles')).toContainText(/[\u3400-\u9fff]/);
      await expect(viewers[1].getByTestId('subtitles')).toContainText(/price|cotton|store/i);
    }
    const before=await Promise.all(viewers.map(media));
    const speechCount=await viewers[0].evaluate(()=>(window as any).__speech.length);
    const beforeSpeechRequests=await viewers[0].evaluate(()=>(window as any).__requests.filter((x:string)=>x==='speech.preference').length);
    const started=Date.now();
    await viewers[0].getByLabel('Display currency',{exact:true}).selectOption('RUB');
    await expect(viewers[0].getByTestId('converted-price')).toHaveText('RUB 123.40');
    await viewers[0].getByLabel('Display currency',{exact:true}).selectOption('USD');
    await expect(viewers[0].getByTestId('converted-price')).toHaveText('USD 1.23');
    const currencySwitchMs=Date.now()-started;
    await expect(viewers[0].getByLabel('Subtitle language',{exact:true})).toHaveValue('zh-CN');
    await expect(viewers[1].getByLabel('Display currency',{exact:true})).toHaveValue('CNY');
    expect(await viewers[0].evaluate(()=>(window as any).__requests.filter((x:string)=>x==='speech.preference').length)).toBe(beforeSpeechRequests);
    await viewers[0].getByLabel('Purchase quantity',{exact:true}).fill('3');
    await expect(viewers[0].getByTestId('canonical-total')).toHaveText('CNY 37.02');
    await expect(viewers[0].getByTestId('converted-total')).toHaveText('USD 3.70');
    await viewers[0].getByRole('button',{name:/Simulate purchase/}).click();
    await expect(viewers[0].getByTestId('purchase-confirmation')).toContainText('NO PAYMENT');
    await expect(seller.getByTestId('seller-purchases')).toContainText('CNY 37.02');
    await expect(seller.getByTestId('seller-purchases')).toContainText('USD 3.70');
    await expect(viewers[1].getByTestId('purchase-confirmation')).toHaveCount(0);
    if(real)await expect.poll(()=>viewers[0].evaluate(()=>(window as any).__speech.length),{timeout:20000}).toBeGreaterThan(speechCount);
    await viewers[0].evaluate(()=>window.scrollTo(0,0));await viewers[1].evaluate(()=>window.scrollTo(0,0));
    await viewers[0].screenshot({path:info.outputPath('viewer-usd-chinese-subtitles.png'),fullPage:true});
    await viewers[1].screenshot({path:info.outputPath('viewer-cny-english-subtitles.png'),fullPage:true});
    await seller.screenshot({path:info.outputPath('seller-simulation.png'),fullPage:true});
    await seller.getByLabel('Select product',{exact:true}).selectOption(b.id);
    await expect(viewers[0].getByTestId('active-product')).toContainText('SYNTHETIC ORIGINAL B');
    await expect(viewers[0].getByTestId('name-fallback')).toBeVisible();
    await expect(viewers[1].getByTestId('active-product')).toContainText('合成商业测试商品 B');
    await expect(viewers[0].getByTestId('original-price')).toHaveText('USD 10.01');
    await expect(viewers[1].getByTestId('converted-price')).toHaveText('CNY 100.10');
    await expect(viewers[0].getByTestId('purchase-confirmation')).toHaveCount(0);
    const after=await Promise.all(viewers.map(media));
    for(let i=0;i<2;i++){expect(after[i].pcs).toBe(before[i].pcs);expect(after[i].tracks).toEqual(before[i].tracks);expect(after[i].frames).toBeGreaterThan(before[i].frames);expect(after[i].audio).toBeGreaterThan(before[i].audio);expect(after[i].gum).toBe(0);}
    let requests=0;viewers[0].on('request',req=>{if(req.url().includes('/api/localization/products/'))requests++;});
    await viewers[0].waitForTimeout(700);expect(requests).toBe(0);
    // A new socket/peer ID restores currency/display language and the separate subtitle revision.
    await viewers[0].evaluate(()=>(window as any).__sockets.find((s:WebSocket)=>s.url.includes('/signaling')&&s.readyState===1).close());
    await expect.poll(async()=>(await media(viewers[0])).pcs,{timeout:15000}).toBeGreaterThan(1);
    await expect(viewers[0].getByLabel('Display currency',{exact:true})).toHaveValue('USD');
    await expect(viewers[0].getByLabel('Display language',{exact:true})).toHaveValue('en');
    await expect(viewers[0].getByLabel('Subtitle language',{exact:true})).toHaveValue('zh-CN');
    if(real)await expect(viewers[0].getByTestId('subtitles')).toContainText(/[\u3400-\u9fff]/,{timeout:20000});
    const observations=await Promise.all(viewers.map(page=>page.evaluate(()=>(window as any).__speech)));
    const statuses=await seller.evaluate(()=>(window as any).__statuses);
    const latencies=observations.flat().map((e:any)=>e.displayed_at-e.capture_end_unix_ms).sort((a:number,b:number)=>a-b);
    const metrics={syntheticProductsAndRates:true,genuineInference:real,currencySwitchMs,before,after,observations,statuses,latencies};
    writeFileSync(info.outputPath('localization-metrics.json'),JSON.stringify(metrics,null,2));console.log('LOCALIZATION_METRICS',JSON.stringify(metrics));
    expect(await seller.evaluate(()=>(window as any).__gum)).toBe(1);
    const stored=(await (await request.get(`/api/products/${a.id}`)).json()).product;expect(stored.price_minor).toBe(1234);expect(stored.currency).toBe('CNY');
    await seller.getByRole('button',{name:/End & release/}).click();await expect(viewers[0].getByTestId('session-status')).toHaveText('ended');
  }finally{await browser.close();}
});
