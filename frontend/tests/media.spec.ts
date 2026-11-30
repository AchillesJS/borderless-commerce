import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';

// All capture below uses Chrome-generated video and a test-only synthetic sine wave.
const audioFile = join(tmpdir(), `borderless-synthetic-audio-${process.pid}.wav`);
const rate = 48000, samples = rate * 2;
const audio = Buffer.alloc(44 + samples * 2);
audio.write('RIFF'); audio.writeUInt32LE(audio.length - 8,4); audio.write('WAVEfmt ',8);
audio.writeUInt32LE(16,16); audio.writeUInt16LE(1,20); audio.writeUInt16LE(1,22);
audio.writeUInt32LE(rate,24); audio.writeUInt32LE(rate*2,28); audio.writeUInt16LE(2,32); audio.writeUInt16LE(16,34);
audio.write('data',36); audio.writeUInt32LE(samples*2,40);
for (let i=0;i<samples;i++) audio.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*440*i/rate)),44+i*2);
writeFileSync(audioFile,audio);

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

const soak=Number(process.env.MEDIA_SOAK_SECONDS || 3);
test('real media: independent viewers, video frames, audio RTP, products, lifecycle and stability', async ({request}, info) => {
  test.setTimeout((soak+100)*1000);
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome', headless:true,
    args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${audioFile}`,'--autoplay-policy=no-user-gesture-required','--disable-background-networking']});
  try {
    const sellerContext=await browser.newContext();
    await instrument(sellerContext);
    const seller=await sellerContext.newPage();
    const viewerContexts=await Promise.all([browser.newContext(),browser.newContext()]);
    for (const context of viewerContexts) await instrument(context,true);
    const viewers=await Promise.all(viewerContexts.map(c=>c.newPage()));
    const base=(process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173');
    const fixture=JSON.parse(readFileSync('../backend/tests/fixtures/synthetic-products.json','utf8'))[0];
    const products=[{...fixture,id:randomUUID(),localized_names:{'zh-CN':'合成媒体测试商品 A'}},{...fixture,id:randomUUID(),localized_names:{'zh-CN':'合成媒体测试商品 B'}}];
    expect((await request.post('/api/imports/products',{data:products})).status()).toBe(201);
    await seller.goto(base+'/studio');
    await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect.poll(()=>seller.getByTestId('local-video').evaluate((v:HTMLVideoElement)=>v.videoWidth)).toBeGreaterThan(0);
    const capture=await seller.evaluate(()=> (window as any).__streams[0].getTracks().map((t:MediaStreamTrack)=>({kind:t.kind,...t.getSettings()})));
    expect(capture.map((t:any)=>t.kind).sort()).toEqual(['audio','video']);
    await seller.getByRole('button',{name:/Start stream/}).click();
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    const url=await seller.getByTestId('join-link').getAttribute('href');
    const started=Date.now();
    for (const viewer of viewers) {
      await viewer.goto(url!);
      await viewer.getByRole('button',{name:/Join stream/}).click();
    }
    await Promise.all(viewers.map(ready));
    await expect(seller.getByTestId('viewer-count')).toHaveText('2');
    const established=Date.now()-started;
    await seller.getByLabel('Select product',{exact:true}).selectOption(products[0].id);
    for (const viewer of viewers) await expect(viewer.getByTestId('active-product')).toContainText('合成媒体测试商品 A');
    const before=await Promise.all(viewers.map(sample));
    // Changing interface labels must preserve the live session, tracks and draft ownership.
    await seller.getByLabel('Interface language').selectOption('zh-CN');
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    await seller.getByLabel('Interface language').selectOption('en');
    await viewers[0].getByLabel('Interface language').selectOption('zh-CN');
    await expect(viewers[0].getByTestId('session-status')).toHaveText('live');
    await viewers[0].getByLabel('Interface language').selectOption('en');
    const relabeled=await Promise.all(viewers.map(sample));
    for(let i=0;i<2;i++){expect(relabeled[i].pcs).toBe(before[i].pcs);expect(relabeled[i].tracks).toEqual(before[i].tracks);}

    await seller.getByLabel('Select product',{exact:true}).selectOption(products[1].id);
    for (const viewer of viewers) await expect(viewer.getByTestId('active-product')).toContainText('合成媒体测试商品 B');
    const after=await Promise.all(viewers.map(sample));
    for(let i=0;i<2;i++) { expect(after[i].pcs).toBe(before[i].pcs); expect(after[i].tracks).toEqual(before[i].tracks); }
    await seller.getByRole('button',{name:/Mute mic/}).click();
    expect(await seller.evaluate(()=> (window as any).__streams[0].getAudioTracks()[0].enabled)).toBe(false);
    await seller.getByRole('button',{name:/Unmute mic/}).click();
    await seller.getByRole('button',{name:/Disable camera/}).click();
    expect(await seller.evaluate(()=> (window as any).__streams[0].getVideoTracks()[0].enabled)).toBe(false);
    await seller.getByRole('button',{name:/Enable camera$/}).click();
    await seller.waitForTimeout(500);
    await seller.evaluate(()=>window.scrollTo(0,0));
    await viewers[0].evaluate(()=>window.scrollTo(0,0));
    await seller.screenshot({path:info.outputPath('studio-desktop.png'),fullPage:true});
    await viewers[0].screenshot({path:info.outputPath('viewer-desktop.png'),fullPage:true});
    const metrics:any={syntheticInput:true, establishedMs:established, capture, initial:before, samples:[]};
    const until=Date.now()+soak*1000;
    let previous=before;
    while(Date.now()<until) {
      await new Promise(resolve=>setTimeout(resolve,Math.min(10000,until-Date.now())));
      const measured=await Promise.all(viewers.map(sample));
      for(let i=0;i<2;i++) {
        expect(measured[i].connected).toBe(1);
        expect(measured[i].video!.frames).toBeGreaterThan(previous[i].video!.frames);
        expect(measured[i].audio!.bytes).toBeGreaterThan(previous[i].audio!.bytes);
      }
      metrics.samples.push(measured);
      previous=measured;
      if(soak>30) console.log(`MEDIA_SOAK ${Math.round((Date.now()-(until-soak*1000))/1000)}s: frames=${measured.map(s=>s.video?.frames)} audioBytes=${measured.map(s=>s.audio?.bytes)}`);
    }
    writeFileSync(info.outputPath('media-metrics.json'),JSON.stringify(metrics,null,2));
    console.log('MEDIA_OBSERVATIONS',JSON.stringify({establishedMs:established,capture,first:before,last:metrics.samples.at(-1)}));
    // Force only the viewer signaling socket closed; reconnect uses real native sockets/PCs.
    await viewers[0].evaluate(()=> (window as any).__sockets.find((s:WebSocket)=>s.url.includes('/signaling') && s.readyState===1).close());
    await expect.poll(async()=>(await sample(viewers[0])).pcs,{timeout:15000}).toBeGreaterThan(1);
    await ready(viewers[0]);
    await expect(viewers[0].getByTestId('active-product')).toContainText('合成媒体测试商品 B');
    await expect(seller.getByTestId('viewer-count')).toHaveText('2');
    await viewers[1].getByRole('button',{name:/Leave stream/}).click();
    await cleanup(viewers[1],false);
    await expect(seller.getByTestId('viewer-count')).toHaveText('1');
    await seller.getByRole('button',{name:/End & release/}).click();
    await cleanup(seller,true);
    await expect(viewers[0].getByTestId('session-status')).toHaveText('ended');
    await cleanup(viewers[0],false);
    // Start again, then route change must terminate session and release capture.
    await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();
    await seller.getByRole('button',{name:/Start stream/}).click();
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    const second=await seller.getByTestId('join-link').getAttribute('href');
    await viewers[0].goto(second!); await viewers[0].getByRole('button',{name:/Join stream/}).click(); await ready(viewers[0]);
    await seller.getByRole('link',{name:/Intelligence/}).click();
    await cleanup(seller,true);
    await expect(viewers[0].getByTestId('session-status')).toHaveText('ended');
  } finally { await browser.close(); }
});

for(const [name,exception] of [['permission denied','NotAllowedError'],['missing devices','NotFoundError'],['device busy','NotReadableError']]) {
  test(`media failure: ${name}`, async({page})=>{
    await page.addInitScript(({exception})=> { navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Synthetic failure test',exception);}; },{exception});
    await page.goto('/studio'); await page.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByTestId('session-status')).toHaveText('error');
    await expect(page.getByRole('button',{name:/Start stream/})).toBeDisabled();
  });
}

test('bounded viewer reconnect exhaustion', async({page})=>{
  test.setTimeout(20000);
  await page.addInitScript(()=>{
    const w=window as any; w.__signalAttempts=0;
    const WS=window.WebSocket;
    window.WebSocket=class extends WS {
      constructor(url:string|URL,protocols?:string|string[]) {
        super(url,protocols);
        if(String(url).includes('/signaling')) {
          w.__signalAttempts++;
          this.addEventListener('open',()=>this.close());
        }
      }
    };
  });
  await page.goto('/live?session=99999999-9999-4999-8999-999999999999');
  await page.getByRole('button',{name:/Join stream/}).click();
  await expect(page.getByTestId('session-status')).toHaveText('error',{timeout:15000});
  expect(await page.evaluate(()=>(window as any).__signalAttempts)).toBe(4);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(()=>(window as any).__signalAttempts)).toBe(4);
});

test('unsupported media browser shows an actionable error', async({page})=>{
  await page.addInitScript(()=>{(window as any).RTCPeerConnection=undefined;});
  await page.goto('/studio');
  await page.getByRole('button',{name:/Enable camera & mic/}).click();
  await expect(page.getByRole('alert')).toContainText('WebRTC');
});

test('host hardware smoke and optional recorder capability probe', async({},info)=>{
  test.skip(process.env.REAL_HARDWARE!=='1','Opt-in physical device probe; default tests use explicit synthetic inputs');
  test.setTimeout(25000);
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true});
  try {
    const context=await browser.newContext({permissions:['camera','microphone']});
    const page=await context.newPage();
    await page.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');
    const result=await page.evaluate(async()=>{
      const formats=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/mp4;codecs=avc1.42E01E,mp4a.40.2'];
      const recorder=Object.fromEntries(formats.map(type=>[type,!!window.MediaRecorder?.isTypeSupported(type)]));
      try {
        const stream=await Promise.race([navigator.mediaDevices.getUserMedia({audio:true,video:true}),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Hardware permission/acquisition timeout (10s)')),10000))]);
        const tracks=stream.getTracks().map(track=>({kind:track.kind,settings:track.getSettings()}));
        stream.getTracks().forEach(track=>track.stop());
        return {ok:true,tracks,recorder};
      } catch(error) { return {ok:false,error:String(error),recorder}; }
    });
    writeFileSync(info.outputPath('host-hardware.json'),JSON.stringify(result,null,2));
    console.log('HOST_HARDWARE',JSON.stringify(result));
    test.skip(!result.ok,'Host physical media unavailable; see host-hardware.json');
  } finally {await browser.close();}
});

test('seller socket loss and device-ended signal release all resources', async()=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,
    args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${audioFile}`,'--autoplay-policy=no-user-gesture-required']});
  try {
    const context=await browser.newContext(); await instrument(context);
    const seller=await context.newPage();
    await seller.goto((process.env.BC_TEST_FRONTEND_ORIGIN || 'http://127.0.0.1:5173') + '/studio');
    await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();
    await seller.getByRole('button',{name:/Start stream/}).click();
    await expect(seller.getByTestId('session-status')).toHaveText('live');
    const viewerContext=await browser.newContext(); await instrument(viewerContext,true);
    const viewer=await viewerContext.newPage();
    await viewer.goto((await seller.getByTestId('join-link').getAttribute('href'))!);
    await viewer.getByRole('button',{name:/Join stream/}).click(); await ready(viewer);
    await seller.evaluate(()=> (window as any).__sockets.find((socket:WebSocket)=>socket.url.includes('/signaling') && socket.readyState===1).close());
    await expect(seller.getByTestId('session-status')).toHaveText('error');
    await cleanup(seller,true);
    await expect(viewer.getByTestId('session-status')).toHaveText('ended');
    await cleanup(viewer,false);
    await seller.getByRole('button',{name:/Enable camera & mic/}).click();
    await expect(seller.getByRole('button',{name:/Start stream/})).toBeEnabled();
    // Reproducible device-removal event injection on a real synthetic capture track.
    await seller.evaluate(()=> (window as any).__streams.at(-1).getVideoTracks()[0].dispatchEvent(new Event('ended')));
    await expect(seller.getByRole('alert')).toContainText('Media device removed');
    await cleanup(seller,true);
  } finally { await browser.close(); }
});
