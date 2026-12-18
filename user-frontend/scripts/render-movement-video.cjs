// Run with PLAYWRIGHT_MODULE pointing to an installed playwright-core when needed.
// Produces a real, silent WebM and its poster without external media services.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 1000 } });
  await page.goto(process.env.BURNVISION_URL || 'http://127.0.0.1:4187/');
  const result = await page.evaluate(async () => {
    await document.fonts.load('700 80px "Barlow Condensed"');
    const canvas = document.createElement('canvas');
    canvas.width = 900; canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    const orange = '#f46b36', paper = '#f6f5f0', muted = '#a9b29e';
    const text = (value, x, y, size = 18, color = paper, heading = false) => {
      ctx.fillStyle = color;
      ctx.font = heading ? `700 ${size}px "Barlow Condensed"` : `500 ${size}px Arial`;
      ctx.fillText(value, x, y);
    };
    const line = (a, b, color, width) => {
      ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
    };
    const joint = (p, radius = 6) => {
      ctx.beginPath(); ctx.arc(...p, radius + 5, 0, Math.PI * 2); ctx.fillStyle = '#f46b3625'; ctx.fill();
      ctx.beginPath(); ctx.arc(...p, radius, 0, Math.PI * 2); ctx.fillStyle = orange; ctx.fill();
      ctx.beginPath(); ctx.arc(...p, 2, 0, Math.PI * 2); ctx.fillStyle = paper; ctx.fill();
    };
    function draw(seconds) {
      const phase = seconds % 5 / 5;
      const depth = (1 - Math.cos(phase * Math.PI * 2)) / 2;
      ctx.fillStyle = '#1b241b'; ctx.fillRect(0, 0, 900, 1000);
      const light = ctx.createRadialGradient(520, 400, 30, 480, 500, 650);
      light.addColorStop(0, '#3b4833'); light.addColorStop(1, '#172015');
      ctx.fillStyle = light; ctx.fillRect(0, 0, 900, 1000);
      // A quiet studio grid establishes the camera space.
      ctx.strokeStyle = '#b2c39b10'; ctx.lineWidth = 1;
      for (let x = 48; x < 900; x += 80) { ctx.beginPath(); ctx.moveTo(x, 190); ctx.lineTo(x, 860); ctx.stroke(); }
      for (let y = 220; y < 860; y += 80) { ctx.beginPath(); ctx.moveTo(45, y); ctx.lineTo(855, y); ctx.stroke(); }
      ctx.fillStyle = '#ffffff12'; ctx.fillRect(48, 151, 804, 1);
      joint([57, 53], 4); text('BURNVISION / MOVEMENT STUDY', 76, 59, 15, muted);
      text('EVERY REP.', 48, 121, 58, paper, true);
      text('IN FOCUS.', 311, 121, 58, orange, true);
      text('01 / SQUAT', 48, 193, 15, muted);
      text('ILLUSTRATED PREVIEW', 655, 193, 12, muted);
      // Shadow, mat and a side-view articulated training figure.
      ctx.fillStyle = '#0c130d55'; ctx.beginPath(); ctx.ellipse(475, 831, 220, 26, 0, 0, Math.PI * 2); ctx.fill();
      line([255, 842], [720, 842], '#a9b29e25', 2);
      const hip = [515 + 83 * depth, 565 + 91 * depth];
      const knee = [515 - 52 * depth, 697 + 18 * depth];
      const ankle = [527, 812];
      const shoulder = [494 + 30 * depth, 391 + 109 * depth];
      const head = [484 + 16 * depth, 318 + 109 * depth];
      const elbow = [390 - 7 * depth, 427 + 82 * depth];
      const wrist = [284, 424 + 80 * depth];
      const offset = p => [p[0] + 31, p[1] - 9];
      // Far limbs, then the near limbs and shirt.
      line(offset(hip), offset(knee), '#59634d', 51);
      line(offset(knee), offset(ankle), '#667158', 43);
      line(offset(shoulder), offset(elbow), '#9c9c82', 31);
      line(offset(elbow), offset(wrist), '#aaa78e', 27);
      line(hip, knee, '#b8c0a5', 61);
      line(knee, ankle, '#c7ccb6', 46);
      line([ankle[0] - 35, 817], [ankle[0] + 36, 817], '#e5e5d6', 24);
      line([558, 808], [590, 808], '#9eaa90', 23);
      const shirt = ctx.createLinearGradient(shoulder[0] - 45, 0, shoulder[0] + 70, 0);
      shirt.addColorStop(0, '#bb4c26'); shirt.addColorStop(.45, orange); shirt.addColorStop(1, '#e8824d');
      line(shoulder, hip, shirt, 102);
      line([shoulder[0], shoulder[1] - 10], [head[0], head[1] + 26], '#c6b79d', 27);
      ctx.fillStyle = '#c6b79d'; ctx.beginPath(); ctx.ellipse(...head, 34, 43, -.13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#343d2c'; ctx.beginPath(); ctx.ellipse(head[0] + 6, head[1] - 21, 32, 26, -.13, Math.PI, Math.PI * 2); ctx.fill();
      line(shoulder, elbow, '#d6c6a9', 35); line(elbow, wrist, '#e2d0b1', 28);
      // Pose landmarks follow the figure rather than a generic scanning effect.
      const bones = [[shoulder,hip],[hip,knee],[knee,ankle],[shoulder,elbow],[elbow,wrist],[head,shoulder]];
      bones.forEach(([a,b]) => line(a,b,'#ffd3aeaa',2));
      [head,shoulder,elbow,wrist,hip,knee,ankle].forEach(p => joint(p));
      const corner = (x,y,dx,dy) => { line([x,y],[x+dx*22,y],orange,2); line([x,y],[x,y+dy*22],orange,2); };
      corner(236,247,1,1); corner(704,247,-1,1); corner(236,863,1,-1); corner(704,863,-1,-1);
      // Small cues flank the figure without masking movement.
      text('POSE', 745, 352, 12, muted); text('IN VIEW', 745, 379, 23, paper, true);
      ctx.fillStyle = '#f46b3640'; ctx.fillRect(746, 394, 84, 3); ctx.fillStyle = orange; ctx.fillRect(746, 394, 72, 3);
      text('CONTROL', 61, 617, 12, muted);
      text(depth > .65 ? 'HOLD YOUR FORM' : depth > .25 ? 'MOVE STEADILY' : 'STAND TALL', 61, 645, 24, paper, true);
      const cue = depth > .65 ? 'Lower with control' : depth > .25 ? 'Find your rhythm' : 'Ready for the next rep';
      ctx.fillStyle = '#10190f'; ctx.fillRect(0, 893, 900, 107);
      ctx.fillStyle = '#ffffff18'; ctx.fillRect(0, 893, 900, 1);
      text(seconds < 5 ? '01' : '02', 48, 966, 65, orange, true);
      text('REPS / DEMO', 124, 935, 12, muted); text(cue, 124, 965, 20, paper);
      text('MOVE. UNDERSTAND. REPEAT.', 599, 954, 12, muted);
    }
    draw(0);
    const poster = canvas.toDataURL('image/webp', 0.9).split(',')[1];
    const stream = canvas.captureStream(0);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm;codecs=vp8';
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2200000 });
    const chunks = []; recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const done = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.start();
    const track = stream.getVideoTracks()[0];
    for (let i = 0; i < 300; i++) { draw(i / 30); track.requestFrame(); await new Promise(resolve => setTimeout(resolve, 1000 / 30)); }
    recorder.stop(); await done; stream.getTracks().forEach(track => track.stop());
    const bytes = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
    let binary = ''; for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { video: btoa(binary), poster };
  });
  const out = path.resolve('public/editorial');
  fs.writeFileSync(path.join(out, 'movement-study.webm'), Buffer.from(result.video, 'base64'));
  fs.writeFileSync(path.join(out, 'movement-study-poster.webp'), Buffer.from(result.poster, 'base64'));
  console.log('Created movement-study.webm and movement-study-poster.webp');
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
