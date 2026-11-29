import { chromium, expect, test } from './fixtures';
import { stat, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';

// Opt-in: real encoded media fixtures, kept outside the distributable app.
test.use({trace:'off'});
const fixtureRoot = process.env.LUMEN_HEAVY_FIXTURES;
test('real near-2GB video has audio, survives switching, pause, blackout and offline reopening', async ({}, testInfo) => {
  test.skip(!fixtureRoot, 'Set LUMEN_HEAVY_FIXTURES to the real encoded media directory');
  test.setTimeout(300000);
  const profile = await mkdtemp('/tmp/lumen-heavy-profile-');
  const context = await chromium.launchPersistentContext(profile, {headless:true,executablePath:process.env.LUMEN_BROWSER_PATH,viewport:{width:1440,height:1000},baseURL:'http://127.0.0.1:4173'});
  await context.addInitScript(() => { if (!location.search.includes('output=')) sessionStorage.setItem('lumen-mode', 'guest'); });
  const page = context.pages()[0];
  try {
  const videoPath = join(fixtureRoot!, 'Video-1850MB-audio.mp4');
  const photoPath = join(fixtureRoot!, 'Foto-6000x6000.png');
  expect((await stat(videoPath)).size).toBeGreaterThan(1800 * 1024 * 1024);
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const popup = page.waitForEvent('popup'); await page.getByRole('button', {name:'Abrir proyección',exact:true}).click();
  let output = await popup; output.on('pageerror', error => errors.push(error.message));
  for (const file of [photoPath, videoPath]) {
    await page.getByRole('button', {name:'Multimedia',exact:true}).click();
    console.log('Importing',file); await page.locator('input[type=file][multiple]').setInputFiles(file);
    const name = file.split('/').pop()!;
    await expect.poll(async () => { const notice = await page.getByRole('alert').allTextContents(); if(notice.length) throw new Error(notice.join(' ')); return page.getByRole('button',{name:`Añadir ${name}`,exact:true}).isVisible(); },{timeout:120000}).toBe(true);
    await page.getByRole('button',{name:`Añadir ${name}`,exact:true}).click();
    await page.locator('.preview-take').click();
    console.log('Controller',await page.locator('.output-state').innerText(),'Output',await output.locator('[data-testid=output-stage]').getAttribute('class'));
    if (file === photoPath) await expect.poll(async () => { const size = await output.locator('img.stage-media').evaluate((img: HTMLImageElement) => ({complete:img.complete,width:img.naturalWidth})); console.log('Photo output:',size); return size.complete && size.width; },{timeout:30000}).toBe(6000);
  }
  const startAudio = async () => {
    const activate = output.getByRole('button',{name:'Activar sonido y reproducir',exact:true});
    await expect.poll(async () => await activate.isVisible() || await output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>!v.paused),{timeout:15000}).toBe(true);
    if (await activate.isVisible()) await activate.click();
    await expect.poll(() => output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>!v.paused && !v.muted && v.volume > 0 && v.videoWidth === 1920 && v.currentTime > 0)).toBe(true);
  };
  await startAudio();
  await output.locator('[data-testid="output-stage"]').click({position:{x:10,y:10}});
  const signal = await output.locator('video.stage-media').evaluate(async (v: HTMLVideoElement) => {
    const audio = new AudioContext(); const analyser = audio.createAnalyser();
    const source = audio.createMediaElementSource(v); source.connect(analyser); analyser.connect(audio.destination); await audio.resume();
    const samples = new Float32Array(analyser.fftSize); let peak=0;
    for(let n=0;n<10;n++){ await new Promise(r=>setTimeout(r,100));analyser.getFloatTimeDomainData(samples);peak=Math.max(peak,...Array.from(samples,Math.abs)); }
    return {state:audio.state,peak};
  });
  expect(signal.state).toBe('running'); expect(signal.peak).toBeGreaterThan(0.01);
  const framesBefore = await output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>v.getVideoPlaybackQuality().totalVideoFrames);
  // Sustained decode: don't infer playback from the existence of a <video> tag.
  await expect.poll(() => output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>v.getVideoPlaybackQuality().totalVideoFrames),{timeout:60000,intervals:[5000]}).toBeGreaterThan(framesBefore+600);
  await page.getByRole('button',{name:'Pausar video',exact:true}).click();
  await expect.poll(() => output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>v.paused)).toBe(true);
  await page.getByRole('button',{name:'Proyectar selección',exact:true}).click(); await startAudio();
  await page.locator('.output-controls').getByRole('button',{name:/Negro/}).click();
  await expect(output.locator('.black-cover')).toBeVisible();
  await expect.poll(() => output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>v.paused)).toBe(true);
  await page.locator('.preview-take').click(); await startAudio();
  for(let n=0;n<3;n++){
    const previousVideo = await output.locator('video.stage-media').elementHandle();
    await page.locator('.program-select').filter({hasText:'Foto-6000x6000'}).click(); await page.locator('.preview-take').click();
    await expect.poll(()=>output.locator('img.stage-media').evaluate((i:HTMLImageElement)=>i.complete && i.naturalWidth)).toBe(6000);
    await expect(output.locator('video.stage-media')).toHaveCount(0);
    expect(await previousVideo!.evaluate((v:HTMLVideoElement)=>v.paused)).toBe(true);
    await page.locator('.program-select').filter({hasText:'Video-1850MB-audio'}).click();await page.locator('.preview-take').click();await startAudio();
  }
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await context.setOffline(true); await page.reload(); await output.reload(); await startAudio();
  await output.close();
  const reopened = page.waitForEvent('popup'); await page.getByRole('button',{name:'Abrir proyección',exact:true}).click();output=await reopened;await startAudio();
  expect(await page.locator('video').evaluateAll(videos=>videos.every(v=>v.muted))).toBe(true);
  await output.screenshot({path:testInfo.outputPath('video-real-1850MB.png')});
  await testInfo.attach('verification',{body:JSON.stringify({videoBytes:(await stat(videoPath)).size,photoBytes:(await stat(photoPath)).size,signal,errors}),contentType:'application/json'});
  expect(errors).toEqual([]);
  } finally { await context.close(); await rm(profile,{recursive:true,force:true}); }
});

test('autoplay rejection offers a real click to enable sound instead of a silent failure', async ({page,context}) => {
  test.skip(!fixtureRoot, 'Requires audio fixture');
  await context.addInitScript(() => {
    window.addEventListener('click', () => { (window as unknown as {audioTestClick?:boolean}).audioTestClick = true; }, true);
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (location.search.includes('output=') && !this.muted && !(window as unknown as {audioTestClick?:boolean}).audioTestClick) return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
      return original.call(this);
    };
  });
  await page.goto('/'); await page.getByRole('button',{name:'Multimedia',exact:true}).click();
  await page.locator('input[type=file][multiple]').setInputFiles(join(fixtureRoot!,'Audio-corto.mp4'));
  await page.getByRole('button',{name:'Añadir Audio-corto.mp4',exact:true}).click();
  const popup=page.waitForEvent('popup');await page.getByRole('button',{name:'Abrir proyección',exact:true}).click();const output=await popup;
  await page.locator('.preview-take').click();
  await output.getByRole('button',{name:'Activar sonido y reproducir',exact:true}).click();
  await expect.poll(()=>output.locator('video.stage-media').evaluate((v:HTMLVideoElement)=>!v.muted && !v.paused && v.currentTime>0)).toBe(true);
  await expect(output.getByRole('alert')).toHaveCount(0);
});

test('output recovers a missed projection message from saved state', async ({page,context}) => {
  await context.addInitScript(() => {
    const original = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function(data) { if(data?.type !== 'SNAPSHOT') original.call(this,data); };
  });
  await page.goto('/');
  const popup=page.waitForEvent('popup'); await page.getByRole('button',{name:'Abrir proyección',exact:true}).click();const output=await popup;
  await page.locator('.preview-take').click();
  await expect(output.locator('.stage-text')).toContainText('En el silencio',{timeout:10000});
  await page.locator('.output-controls').getByRole('button',{name:/Negro/}).click();await expect(output.locator('.black-cover')).toBeVisible();
  await page.getByRole('button',{name:'Presentar',exact:true}).click();await expect(output.locator('.stage-text')).toContainText('En el silencio');
});
