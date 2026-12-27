/* Does "loopbackWithoutChrome" really take the sound of other programs and leave out this app's own? Run by .github/workflows/sound.yml */
const { app, BrowserWindow, desktopCapturer, session } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  os = require('node:os');
const out = {},
  file = path.join(process.env.OUT || '.', 'sound.json');
const save = () => fs.writeFileSync(file, JSON.stringify(out, null, 1));
function wav(f, hz, sec) {
  const n = 48000 * sec,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0), b.writeUInt32LE(36 + n * 2, 4), b.write('WAVEfmt ', 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(48000, 24), b.writeUInt32LE(96000, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write('data', 36), b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((i * hz * 2 * Math.PI) / 48000) * 9000), 44 + i * 2);
  fs.writeFileSync(f, b);
}
const page = `(async()=>{
  const c=new AudioContext(),o=c.createOscillator(),g=c.createGain();o.frequency.value=440;g.gain.value=.3;o.connect(g).connect(c.destination);o.start();
  const s=await navigator.mediaDevices.getDisplayMedia({video:true,audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  s.getVideoTracks().forEach(t=>t.stop());const t=s.getAudioTracks()[0];
  const a=c.createAnalyser();a.fftSize=8192;c.createMediaStreamSource(new MediaStream([t])).connect(a);
  await new Promise(r=>setTimeout(r,3000));const f=new Float32Array(a.frequencyBinCount),at=h=>{const i=Math.round(h*a.fftSize/c.sampleRate);return Math.round(Math.max(...f.slice(i-2,i+3)))};
  const l=[];for(let i=0;i<5;i++){a.getFloatFrequencyData(f);l.push([at(440),at(1000),at(3000)]);await new Promise(r=>setTimeout(r,300))}
  const r={ctx:c.state,track:t.readyState,label:t.label,own440:Math.max(...l.map(x=>x[0])),other1000:Math.max(...l.map(x=>x[1])),none3000:Math.max(...l.map(x=>x[2]))};t.stop();c.close();return r})()`;
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(async () => {
  setTimeout(() => (save(), app.exit(1)), 70e3);
  const tone = path.join(os.tmpdir(), 'tone.wav');
  wav(tone, 1000, 60);
  const p = spawn('powershell', ['-NoProfile', '-Command', `(New-Object Media.SoundPlayer '${tone}').PlaySync()`], { windowsHide: true });
  const w = new BrowserWindow({ show: true, width: 400, height: 300 });
  await w.loadFile(path.join(__dirname, 'page.html'));
  await new Promise(r => setTimeout(r, 3000));
  for (const id of ['loopback', 'loopbackWithoutChrome']) {
    session.defaultSession.setDisplayMediaRequestHandler((q, ok) => desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then(l => ok({ video: l[0], audio: { id, name: 'System audio' } })));
    out[id] = await w.webContents.executeJavaScript(page, true).catch(e => ({ err: String(e) }));
    save();
  }
  p.kill();
  const a = out.loopback,
    b = out.loopbackWithoutChrome;
  out.good = a.own440 > -60 && a.other1000 > -60 && b.other1000 > -60 && b.own440 < b.other1000 - 40;
  save();
  app.exit(out.good ? 0 : 1);
});
