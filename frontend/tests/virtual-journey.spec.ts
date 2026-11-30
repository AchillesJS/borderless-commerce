import { chromium, expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
async function instrument(context: BrowserContext, viewer = false) {
  await context.addInitScript(({viewer}) => {
    const w = window as any;
    w.__pcs=[]; w.__streams=[]; w.__sockets=[]; w.__gumCalls=0;
    const PC=window.RTCPeerConnection;
    window.RTCPeerConnection=class extends PC { constructor(config?: RTCConfiguration) { super(config); w.__pcs.push(this); } };
    const WS=window.WebSocket;
    window.WebSocket=class extends WS { constructor(url:string|URL, protocols?:string|string[]) { super(url,protocols); w.__sockets.push(this); } };
    const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async constraints => {
      w.__gumCalls++;
      if (viewer) throw new Error('Viewer must never acquire local media');
      const stream=await gum(constraints); w.__streams.push(stream); return stream;
    };
  }, {viewer});
}
async function sample(page: Page) {
  return page.evaluate(async () => {
    const w=window as any;
    const pcs:RTCPeerConnection[]=w.__pcs;
    const pc=pcs.find(pc=>pc.connectionState==='connected');
    const reports=pc ? [...(await pc.getStats()).values()] : [];
    const video=reports.find(r=>r.type==='inbound-rtp' && r.kind==='video');
    const audio=reports.find(r=>r.type==='inbound-rtp' && r.kind==='audio');
    const element=document.querySelector('[data-testid="remote-video"]') as HTMLVideoElement;
    return {timestamp:Date.now(), pcs:pcs.length, connected:pcs.filter(p=>p.connectionState==='connected').length,
      video:video ? {bytes:video.bytesReceived, frames:video.framesDecoded, fps:video.framesPerSecond, width:video.frameWidth, height:video.frameHeight} : null,
      audio:audio ? {bytes:audio.bytesReceived, packets:audio.packetsReceived, energy:audio.totalAudioEnergy, samples:audio.totalSamplesReceived} : null,
      renderedFrames:element?.getVideoPlaybackQuality().totalVideoFrames || 0,
      width:element?.videoWidth || 0, height:element?.videoHeight || 0,
      tracks:element?.srcObject instanceof MediaStream ? element.srcObject.getTracks().map(t=>({id:t.id,kind:t.kind,state:t.readyState})) : [],
      gumCalls:w.__gumCalls};
  });
}
async function ready(page: Page) {
  await expect.poll(async()=> (await sample(page)).video?.frames || 0,{timeout:25000}).toBeGreaterThan(5);
  await expect.poll(async()=> (await sample(page)).audio?.energy || 0,{timeout:15000}).toBeGreaterThan(0);
  await expect.poll(async()=> (await sample(page)).renderedFrames,{timeout:10000}).toBeGreaterThan(0);
  expect((await sample(page)).gumCalls).toBe(0);
}
async function cleanup(page: Page, local: boolean) {
  await expect.poll(()=>page.evaluate(({local})=>{
    const w=window as any;
    return w.__pcs.every((pc:RTCPeerConnection)=>pc.connectionState==='closed') &&
      (!local || w.__streams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')));
  },{local})).toBe(true);
}


// All products/scenes are synthetic. Images are local test fixtures, never normal content.
test('virtual journey: actual remote pixels, stable native tracks, draw, product reset and cleanup', async ({request}, info) => {
  test.setTimeout(100000);
  const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,args:[
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
    ...(process.env.SPEECH_REAL==='1'?[`--use-file-for-fake-audio-capture=${process.env.SPEECH_FIXTURE || '/private/tmp/borderless-test-speech.wav'}`]:[]),'--autoplay-policy=no-user-gesture-required']});
  try {
    const sc=await browser.newContext();await instrument(sc);
    await sc.addInitScript(()=>{
      const w=window as any; w.__canvasStreams=[];w.__offers=0;
      const offer=RTCPeerConnection.prototype.createOffer;(RTCPeerConnection.prototype as any).createOffer=function(...args:any[]){w.__offers++;return (offer as any).apply(this,args);};
      const capture=HTMLCanvasElement.prototype.captureStream;
      HTMLCanvasElement.prototype.captureStream=function(rate?:number){const s=capture.call(this,rate);w.__canvasStreams.push(s);return s;};
    });
    await sc.route('**/journey-assets/synthetic-*.png',route=>route.fulfill({contentType:'image/png',body:readFileSync('tests/fixtures/'+new URL(route.request().url()).pathname.split('/').at(-1))}));
    const seller=await sc.newPage(); const vc=await browser.newContext();await instrument(vc,true);const viewer=await vc.newPage();
    await viewer.addInitScript(()=>{(window as any).__subs=[];window.addEventListener('borderless-subtitle',(e:any)=>(window as any).__subs.push(e.detail));});
    const fixture=JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json','utf8'))[0];
    const products=[{...fixture,id:randomUUID()},{...fixture,id:randomUUID()}];
    expect((await request.post('/api/imports/products',{data:products})).status()).toBe(201);
    await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();await seller.getByRole('button',{name:/Start stream/}).click();
    await seller.getByLabel('Select product',{exact:true}).selectOption(products[0].id);
    await viewer.goto((await seller.getByTestId('join-link').getAttribute('href'))!);await viewer.getByRole('button',{name:/Join stream/}).click();await ready(viewer);
    await viewer.getByLabel('Subtitle language',{exact:true}).selectOption('zh-CN');
    const before=await sample(viewer);
    const manifest={version:1,productId:products[0].id,scenes:['product','origin','process','culture'].map(kind=>({id:kind,kind,titles:{en:'Synthetic '+kind,'zh-CN':'合成测试'},descriptions:{en:'Synthetic test only; no product or history claims'},media:'/journey-assets/synthetic-'+kind+'.png',evidence:[],attribution:'TASK-007 generated test fixture, CC0',synthetic:true}))};
    const upload=async(m:any)=>seller.getByLabel('Import scene manifest',{exact:true}).setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(m))});
    await upload({...manifest,productId:products[1].id});await expect(seller.getByRole('alert')).toContainText('Invalid manifest');
    await upload(manifest);await expect(seller.getByLabel('Broadcast scene')).toContainText('Synthetic culture');
    if(process.env.SPEECH_REAL==='1'){
      await seller.getByRole('button',{name:/Enable AI translation/}).click();
      await expect.poll(()=>viewer.evaluate(()=>(window as any).__subs.length),{timeout:30000}).toBeGreaterThan(0);
    }
    const pixel=()=>viewer.getByTestId('remote-video').evaluate((v:HTMLVideoElement)=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d')!;x.drawImage(v,0,0,1280,720);return [...x.getImageData(100,100,1,1).data];});
    for(const kind of ['product','origin','process','culture']){
      await seller.getByLabel('Broadcast scene').selectOption(kind);
      const colors:Record<string,number[]>={product:[235,20,20],origin:[20,220,220],process:[235,220,20],culture:[235,20,215]};
      await expect.poll(async()=>{const p=await pixel();return colors[kind].every((c,i)=>Math.abs(p[i]-c)<45);}).toBe(true);
    }
    const subCount=await viewer.evaluate(()=>(window as any).__subs.length);
    await seller.getByLabel('Presenter picture-in-picture',{exact:true}).check();
    await expect(seller.getByLabel('Presenter picture-in-picture',{exact:true})).toBeChecked();
    await expect.poll(()=>viewer.getByTestId('remote-video').evaluate((v:HTMLVideoElement)=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d')!;x.drawImage(v,0,0,1280,720);const p=x.getImageData(1100,100,1,1).data;return p[0]>180 && p[1]<60 && p[2]>150;})).toBe(false);
    await expect.poll(()=>seller.getByTestId('broadcast-preview').evaluate((v:HTMLVideoElement)=>v.paused)).toBe(false);
    await expect(seller.getByRole('button',{name:/Play audio & video/})).toHaveCount(0);
    await seller.setViewportSize({width:1440,height:1000});
    await seller.locator('[data-integration-slot="scenes"]').scrollIntoViewIfNeeded();
    await seller.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();});
    await seller.screenshot({path:info.outputPath('studio-synthetic-pip.png')});
    await viewer.setViewportSize({width:1440,height:1000});
    await viewer.getByTestId('remote-video').scrollIntoViewIfNeeded();
    await viewer.screenshot({path:info.outputPath('remote-synthetic-scene.png')});
    if(process.env.SPEECH_REAL==='1')await expect.poll(()=>viewer.evaluate(()=>(window as any).__subs.length),{timeout:20000}).toBeGreaterThan(subCount);
    expect(await seller.evaluate(()=>(window as any).__offers)).toBe(1);
    if(process.env.SPEECH_REAL==='1')expect(await viewer.evaluate(()=>(window as any).__subs.some((s:any)=>s.target_language==='zh-CN' && /[\u3400-\u9fff]/.test(s.translated_text)))).toBe(true);
    const after=await sample(viewer);expect(after.pcs).toBe(before.pcs);expect(after.tracks).toEqual(before.tracks);expect(after.audio!.bytes).toBeGreaterThan(before.audio!.bytes);expect(after.audio!.energy).toBeGreaterThan(before.audio!.energy);
    expect(await seller.evaluate(()=>{const w=window as any;return w.__pcs[0].getSenders().find((s:RTCRtpSender)=>s.track?.kind==='audio').track===w.__streams[0].getAudioTracks()[0];})).toBe(true);
    await seller.getByRole('button',{name:'Start draw',exact:true}).click();await viewer.getByRole('button',{name:'Participate in draw'}).click();await expect(seller.getByTestId('draw-result')).toContainText('Participants: 1');await seller.getByRole('button',{name:'Close draw',exact:true}).click();await expect(viewer.getByTestId('draw-result')).toContainText(/closed.*Winner: [0-9a-f]/);
    await viewer.screenshot({path:info.outputPath('remote-simulated-draw-result.png'),fullPage:true});
    await seller.getByRole('button',{name:'Return to live camera'}).click();await expect(seller.getByLabel('Broadcast scene')).toHaveValue('camera');
    await seller.getByLabel('Broadcast scene').selectOption('culture');
    await seller.getByLabel('Select product',{exact:true}).selectOption(products[1].id);await expect(seller.getByLabel('Broadcast scene')).toHaveValue('camera');await expect(seller.getByLabel('Broadcast scene').locator('option')).toHaveCount(1);
    await expect.poll(async()=>{const p=await pixel();return p[0]>180 && p[1]<60 && p[2]>150;}).toBe(false);
    writeFileSync(info.outputPath('journey-metrics.json'),JSON.stringify({synthetic:true,before,after,subtitlesBeforeScene:subCount,subtitlesAfterScene:await viewer.evaluate(()=>(window as any).__subs.length)},null,2));
    await seller.getByRole('button',{name:/End & release/}).click();await cleanup(seller,true);await cleanup(viewer,false);
    expect(await seller.evaluate(()=>(window as any).__canvasStreams.every((s:MediaStream)=>s.getTracks().every(t=>t.readyState==='ended')))).toBe(true);
    await expect(seller.getByTestId('draw-result')).toHaveText('No draw');await expect(viewer.getByTestId('draw-result')).toHaveText('No draw');
  } finally {await browser.close();}
});

test('journey manifest rejects remote media, duplicate IDs, unverified evidence and synthetic leakage',async({page})=>{
  await page.goto('/studio');
  const result=await page.evaluate(async()=>{
    const path='/src/features/virtual-journey/manifest.ts';
    const {parseManifest}=await import(path);
    const scene={id:'culture',kind:'culture',titles:{en:'Reviewed title'},descriptions:{en:'Reviewed description'},media:'/api/assets/products/reviewed.png',evidence:['verified'],attribution:'Licensed source',synthetic:false};
    const manifest={version:1,productId:'product',scenes:[scene]};
    const valid=parseManifest(manifest,'product',['verified'],false).scenes.length;
    const rejected=[
      {...manifest,productId:'other'},
      {...manifest,scenes:[scene,scene]},
      {...manifest,scenes:[{...scene,media:'https://example.com/test.png'}]},
      {...manifest,scenes:[{...scene,media:'/journey-assets/../private.png'}]},
      {...manifest,scenes:[{...scene,evidence:[]}]},
      {...manifest,scenes:[{...scene,evidence:['unverified']}]},
      {...manifest,scenes:[{...scene,synthetic:true,evidence:[]}]},
    ].map(m=>{try{parseManifest(m,'product',['verified'],false);return false;}catch{return true;}});
    return {valid,rejected};
  });
  expect(result.valid).toBe(1);expect(result.rejected).toEqual(Array(7).fill(true));
});
