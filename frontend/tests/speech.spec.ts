import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

async function instrument(context:BrowserContext,viewer=false){
  await context.addInitScript(({viewer})=>{
    const w=window as any;w.__pcs=[];w.__speech=[];w.__streams=[];w.__gum=0;w.__statuses=[];w.__recognized=[];w.__contexts=[];w.__audioSockets=[];
    const AC=window.AudioContext;
    window.AudioContext=class extends AC{constructor(options?:AudioContextOptions){super(options);w.__contexts.push(this);}};
    const WS=window.WebSocket;
    window.WebSocket=class extends WS{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols);if(String(url).includes('/api/speech/audio'))w.__audioSockets.push(this);this.addEventListener('message',({data})=>{try{const event=JSON.parse(data);if(event.type==='speech'){const speech=event.speech_event;if(speech.status)w.__statuses.push(speech.status);if(speech.transcript)w.__recognized.push(speech.transcript);}}catch{}});}};
    const PC=window.RTCPeerConnection;
    window.RTCPeerConnection=class extends PC{constructor(config?:RTCConfiguration){super(config);w.__pcs.push(this);}};
    const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async constraints=>{w.__gum++;if(viewer)throw Error('Viewer capture forbidden');const stream=await gum(constraints);w.__streams.push(stream);return stream;};
    const pending:any[]=[];
    const rendered=()=>{
      const text=document.querySelector('[data-testid="subtitles"]')?.textContent;
      for(let i=pending.length-1;i>=0;i--){
        if(text===pending[i].translated_text){w.__speech.push({...pending[i],displayed_at:Date.now()});pending.splice(i,1);}
      }
    };
    new MutationObserver(rendered).observe(document,{subtree:true,childList:true,characterData:true});
    window.addEventListener('borderless-subtitle',(event:any)=>{pending.push(event.detail);queueMicrotask(rendered);});
  },{viewer});
}
async function media(page:Page){return page.evaluate(async()=>{
  const pcs:RTCPeerConnection[]=(window as any).__pcs;
  const pc=pcs.find(p=>p.connectionState==='connected');
  const stats=pc?[...(await pc.getStats()).values()]:[];
  return {pcs:pcs.length,frames:stats.find(s=>s.type==='inbound-rtp' && s.kind==='video')?.framesDecoded || 0,audio:stats.find(s=>s.type==='inbound-rtp' && s.kind==='audio')?.bytesReceived || 0,gum:(window as any).__gum};
});}

test('genuine local speech: English and Chinese subtitles while native WebRTC continues',async({},info)=>{
  test.skip(process.env.SPEECH_REAL!=='1','Opt-in genuine installed-model test; protocol mocks are tested separately');
  test.setTimeout(100000);
  const fixture=process.env.SPEECH_FIXTURE || '/private/tmp/borderless-test-speech.wav';
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,args:[
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',`--use-file-for-fake-audio-capture=${fixture}`,
    '--autoplay-policy=no-user-gesture-required','--disable-background-networking']});
  try{
    const sellerContext=await browser.newContext();await instrument(sellerContext);
    const seller=await sellerContext.newPage();await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');
    await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();
    await seller.getByRole('button',{name:/Start stream/}).click();
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    const url=(await seller.getByTestId('join-link').getAttribute('href'))!;
    const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
    const viewers:Page[]=[];
    for(const context of contexts){await instrument(context,true);const page=await context.newPage();await page.goto(url);await page.getByRole('button',{name:/Join stream/}).click();viewers.push(page);}
    await viewers[0].getByLabel('Subtitle language',{exact:true}).selectOption('zh-CN');
    for(const viewer of viewers)await expect.poll(async()=>(await media(viewer)).frames).toBeGreaterThan(5);
    expect(await seller.evaluate(()=>(window as any).__gum)).toBe(1);
    await expect(seller.getByTestId('speech-status')).toContainText('disabled');
    await seller.getByRole('button',{name:/Enable AI translation/}).click();
    await expect(seller.getByTestId('speech-status')).toContainText(/ready|processing/,{timeout:25000});
    await expect.poll(()=>viewers[0].evaluate(()=>(window as any).__speech.length),{timeout:30000}).toBeGreaterThan(1);
    await expect.poll(()=>viewers[1].evaluate(()=>(window as any).__speech.length),{timeout:20000}).toBeGreaterThan(1);
    const chinese=await viewers[0].evaluate(()=>(window as any).__speech);
    const english=await viewers[1].evaluate(()=>(window as any).__speech);
    expect(chinese.every((event:any)=>event.target_language==='zh-CN' && /[\u3400-\u9fff]/.test(event.translated_text))).toBe(true);
    expect(chinese.some((event:any)=>/棉/.test(event.translated_text) && /20/.test(event.translated_text) && /美元/.test(event.translated_text))).toBe(true);
    expect(english.some((event:any)=>/cotton/i.test(event.translated_text) && /20/.test(event.translated_text))).toBe(true);
    expect(english.every((event:any)=>event.target_language==='en' && /[a-z]/i.test(event.translated_text))).toBe(true);
    await expect(viewers[0].getByTestId('subtitles')).toContainText(/[\u3400-\u9fff]/);
    await expect(viewers[1].getByTestId('subtitles')).toContainText(/cotton|price/i);
    await viewers[0].evaluate(()=>window.scrollTo(0,0));
    await viewers[0].screenshot({path:info.outputPath('speech-viewer-chinese.png'),fullPage:true});
    const before=await Promise.all(viewers.map(media));
    // Dynamic per-viewer preference update: no media PC replacement.
    await viewers[0].getByLabel('Subtitle language',{exact:true}).selectOption('en');
    const count=await viewers[0].evaluate(()=>(window as any).__speech.length);
    await expect.poll(()=>viewers[0].evaluate(()=>(window as any).__speech.length),{timeout:20000}).toBeGreaterThan(count);
    const last=await viewers[0].evaluate(()=>(window as any).__speech.at(-1));expect(last.target_language).toBe('en');
    const after=await Promise.all(viewers.map(media));
    for(let i=0;i<2;i++){expect(after[i].pcs).toBe(before[i].pcs);expect(after[i].frames).toBeGreaterThan(before[i].frames);expect(after[i].audio).toBeGreaterThan(before[i].audio);expect(after[i].gum).toBe(0);}
    await seller.getByRole('button',{name:/Mute mic/}).click();
    await expect(viewers[0].getByTestId('subtitles')).toContainText('Waiting for speech');
    await expect.poll(()=>seller.evaluate(()=>(window as any).__contexts.every((context:AudioContext)=>context.state==='closed'))).toBe(true);
    const muted=await viewers[0].evaluate(()=>(window as any).__speech.length);
    await seller.waitForTimeout(2500);
    expect(await viewers[0].evaluate(()=>(window as any).__speech.length)).toBe(muted);
    await seller.getByRole('button',{name:/Unmute mic/}).click();
    await expect.poll(()=>viewers[0].evaluate(()=>(window as any).__speech.length),{timeout:20000}).toBeGreaterThan(muted);
    await seller.evaluate(()=>window.scrollTo(0,0));await viewers[0].evaluate(()=>window.scrollTo(0,0));
    await seller.screenshot({path:info.outputPath('speech-studio.png'),fullPage:true});
    await viewers[0].screenshot({path:info.outputPath('speech-viewer.png'),fullPage:true});
    const observations=await Promise.all(viewers.map(page=>page.evaluate(()=>(window as any).__speech)));
    const latencies=observations.flat().map((event:any)=>event.displayed_at-event.capture_end_unix_ms).sort((a:number,b:number)=>a-b);
    const statuses=await seller.evaluate(()=>(window as any).__statuses);
    const recognized=await seller.evaluate(()=>(window as any).__recognized);
    const metrics={syntheticSpeech:true,chinese,english,observations,before,after,statuses,recognized,latencies,median:latencies[Math.floor(latencies.length/2)],worst:latencies.at(-1)};
    writeFileSync(info.outputPath('speech-metrics.json'),JSON.stringify(metrics,null,2));console.log('GENUINE_SPEECH_OBSERVATIONS',JSON.stringify(metrics));
    await seller.getByRole('button',{name:/End & release/}).click();
    await expect(viewers[0].getByTestId('session-status')).toHaveText('ended');
    const ended=await viewers[0].evaluate(()=>(window as any).__speech.length);await seller.waitForTimeout(1200);
    expect(await viewers[0].evaluate(()=>(window as any).__speech.length)).toBe(ended);
    await expect.poll(()=>seller.evaluate(()=>(window as any).__contexts.length>0 && (window as any).__contexts.every((context:AudioContext)=>context.state==='closed') && (window as any).__audioSockets.every((socket:WebSocket)=>socket.readyState===3))).toBe(true);
    expect(await seller.evaluate(()=>(window as any).__streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
  }finally{await browser.close();}
});

test('unavailable real provider leaves native media and product controls operational',async({request})=>{
  test.skip(process.env.SPEECH_FAILURE!=='1','Separate real-provider missing-model failure run');
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  try{
    const product={...JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json','utf8'))[0],id:randomUUID()};
    expect((await request.post('/api/imports/products',{data:[product]})).status()).toBe(201);
    const sellerContext=await browser.newContext();await instrument(sellerContext);
    const viewerContext=await browser.newContext();await instrument(viewerContext,true);
    const seller=await sellerContext.newPage(),viewer=await viewerContext.newPage();
    await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();await seller.getByRole('button',{name:/Start stream/}).click();
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    await viewer.goto((await seller.getByTestId('join-link').getAttribute('href'))!);await viewer.getByRole('button',{name:/Join stream/}).click();
    await expect.poll(async()=>(await media(viewer)).frames).toBeGreaterThan(5);
    const before=await media(viewer);
    await seller.getByRole('button',{name:/Enable AI translation/}).click();
    await expect(seller.getByTestId('speech-status')).toContainText('error',{timeout:10000});
    await expect(seller.getByText(/Whisper weights missing/)).toBeVisible();
    await seller.waitForTimeout(800);
    const after=await media(viewer);expect(after.pcs).toBe(before.pcs);expect(after.frames).toBeGreaterThan(before.frames);expect(after.audio).toBeGreaterThan(before.audio);
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    await seller.getByLabel('Select product',{exact:true}).selectOption(product.id);
    await expect(viewer.getByTestId('active-product')).toContainText(product.localized_names['zh-CN']);
    expect((await request.get('/api/health')).ok()).toBe(true);
    await seller.getByRole('button',{name:/End & release/}).click();
    await expect(viewer.getByTestId('session-status')).toHaveText('ended');
  }finally{await browser.close();}
});
