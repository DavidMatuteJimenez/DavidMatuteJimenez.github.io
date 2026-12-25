'use strict';

const byId = id => document.getElementById(id);
const root = document.documentElement;
const game = document.querySelector('.game');
const dialog = document.querySelector('dialog');
const player = byId('player');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const isPro = () => root.classList.contains('pro');
const keys = new Set();
const visited = new Set();
const hours = new Date().getHours();
let sound = false, audio;
let footing = null, hitTarget = null;
let pending = 0, messageTimer, activeStop = 0;
let x = 10, y = 0, vx = 0, vy = 0, direction = 1, score = 0;
let width, height, unit, blocks = [], ground, lastFrame = 0;

// Each view has its own theme preference. The adventure starts on local time.
function preference(key, value) {
  try {
    if (value !== undefined) localStorage.setItem(key, value);
    return localStorage.getItem(key);
  } catch { return null; }
}
function setTheme(change = false) {
  const key = isPro() ? 'professionalDark' : 'adventureNight';
  const setting = preference(key);
  const initial = isPro() ? matchMedia('(prefers-color-scheme: dark)').matches : hours < 6 || hours >= 18;
  let dark = setting === null ? initial : setting === 'true';
  if (change) {
    dark = !dark;
    preference(key, String(dark));
  }
  root.classList.toggle('dark', dark && isPro());
  root.classList.toggle('night', dark && !isPro());
  byId('theme').setAttribute('aria-label', isPro() ? 'Dark mode' : 'Night mode');
  byId('theme').setAttribute('aria-pressed', String(dark));
  byId('theme').querySelector('path').setAttribute('d', dark
    ? 'M12 6a6 6 0 1 0 .01 0M12 0v4M12 20v4M0 12h4M20 12h4M3 3l3 3M18 18l3 3M3 21l3-3M18 6l3-3'
    : 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z');
}
function mode() {
  keys.clear();
  cancelPending();
  byId('mode').textContent = isPro() ? 'Adventure view' : 'Professional view';
  setTheme();
  if (!isPro()) measure();
}
byId('mode').onclick = () => {
  root.classList.toggle('pro');
  const url = new URL(location.href);
  if (isPro()) url.searchParams.set('view', 'professional');
  else url.searchParams.delete('view');
  url.hash = '';
  if (location.protocol !== 'file:') history.replaceState(null, '', url);
  mode();
  window.scrollTo(0, 0);
};
byId('theme').onclick = () => { setTheme(true); effect(440); };

// Short synthesized sound effects, off by default.
function effect(hz, end = hz) {
  if (!sound) return;
  const tone = audio.createOscillator(), gain = audio.createGain();
  tone.type = 'square';
  tone.frequency.value = hz;
  tone.frequency.exponentialRampToValueAtTime(end, audio.currentTime + .13);
  gain.gain.value = .035;
  gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .17);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + .18);
}
byId('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  byId('sound').setAttribute('aria-pressed', String(sound));
  byId('audioIcon').setAttribute('d', sound ? 'M16 8Q20 12 16 16M19 5Q26 12 19 19' : 'M16 9L22 15M22 9L16 15');
  effect(660);
};

// Filters work independently inside the dialog and on the page.
document.addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  const section = button.closest('#panel, #projects');
  const selected = button.dataset.filter;
  section.querySelectorAll('[data-filter]').forEach(tab =>
    tab.setAttribute('aria-pressed', String(tab === button)));
  section.querySelectorAll('[data-group]').forEach(item => {
    item.hidden = selected !== '0' && selected !== item.dataset.group;
  });
});

// Original pixel icons for the six rewards, drawn on small transparent canvases.
const art = {
  projects: ['.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbwwbbbbbk.', '.kbbwbbbbbk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', 'kwwwwwwwwwwk','kkkkkkkkkkkk'],
  experience: ['....kkkk....','...koookk...','kkkkkkkkkkkk','kooooooooook','kooooooooook','kkkkkyykkkkk','koookyykoook','kooooooooook','kkkkkkkkkkkk'],
  certifications: ['.rrr..bbb.','..rrrbbb..','...rrrr...','..kkkkkk..','.kyywwyyk.','kyyyywyyyk','kyyywwwyyk','.kyyyyyyk.','..kkkkkk..'],
  skills: ['....kkkk....','.kk.kbbk.kk.','.kbkkbbkkbk.','..kbbbbbbk..','kkbbkkkkbbkk','kbbbk..kbbbk','kbbbk..kbbbk','kkbbkkkkbbkk','..kbbbbbbk..','.kbkkbbkkbk.','.kk.kbbk.kk.','....kkkk....'],
  resume: ['.kkkkkkkkkk.','kywwwwwwwyyk','kkwwwwwwwkkk','.kwkkkkwwk..','.kwwwwwwwk..','.kwkkkkwwk..','.kwwwwwwwk..','kkwwwwwwwkk.','kyyyyyyyyyk.','.kkkkkkkkk..'],
  contact: ['kkkkkkkkkkkk','krwwwwwwwwrk','kwrrwwwwrrwk','kwwwrrrrwwwk','kwwwwwwwwwwk','kwwwwwwwwwwk','kkkkkkkkkkkk']
};
function icon(name) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  const colors = {k:'#182444',w:'#fff8de',y:'#ffce36',b:'#65d6fe',r:'#ed5141',o:'#c67839'};
  art[name].forEach((line,row) => [...line].forEach((c,col) => {
    if (colors[c]) {
      ctx.fillStyle = colors[c];
      ctx.fillRect(col + Math.floor((16-line.length)/2), row + Math.floor((16-art[name].length)/2), 1, 1);
    }
  }));
  return canvas.toDataURL();
}
const labels = ['Projects','Experience','Certifications','Skills','Resume','Contact'];
const stops = labels.map((label,i) => {
  const id = label.toLowerCase();
  const button = document.createElement('button');
  button.className = 'stop';
  button.dataset.section = id;
  button.style.setProperty('--x', (10+i*16)+'%');
  button.style.setProperty('--m', (11+i*15.6)+'%');
  button.innerHTML = '<span class="tag">'+label+'</span><img alt=""><span class="brick"></span>';
  button.querySelector('img').src = id === 'skills' ? icon(id) : id+'.png';
  button.onclick = () => activate(button);
  byId('stops').append(button);
  return button;
});
const coins = [18,34,50,66,82].map(position => {
  const image = new Image();
  image.src = 'coin.png';
  image.alt = '';
  image.className = 'coin';
  image.style.left = position+'%';
  byId('coins').append(image);
  return {position,image};
});
function message(text) {
  clearTimeout(messageTimer);
  byId('toast').textContent = text;
  messageTimer = setTimeout(() => byId('toast').textContent = '', 7000);
}
function cancelPending() {
  clearTimeout(pending);
  pending = 0;
  game.querySelectorAll('.prize').forEach(el => el.remove());
}
function openPanel(id, notice = '') {
  hitTarget = null;
  y = footing?.surface ?? 0;
  vy = vx = 0;
  keys.clear();
  const panel = byId('panel');
  panel.replaceChildren(...Array.from(byId(id).children, entry => entry.cloneNode(true)));
  if (notice) {
    const note = document.createElement('p');
    note.className = 'unlock';
    note.textContent = notice;
    panel.prepend(note);
  }
  dialog.setAttribute('aria-label', id);
  dialog.showModal();
  dialog.scrollTop = 0;
}
player.onclick = () => { if (!pending) openPanel('about'); };
dialog.onclick = event => {
  if (event.target.closest('a[href^="#"]')) dialog.close();
};
function activate(button) {
  if (pending || dialog.open) return;
  keys.clear();
  vx = 0;
  const id = button.dataset.section;
  const fresh = !visited.has(id);
  const notes = [];
  visited.add(id);
  button.classList.add('visited');
  button.setAttribute('aria-label', id+' visited');
  byId('progress').textContent = '★ '+visited.size+' / 6';
  if (fresh && id === 'resume') notes.push('★ Graduation cap unlocked · M.S. in Digital Forensics and Cybersecurity');
  const complete = fresh && visited.size === stops.length;
  if (complete) notes.push('★ All six sections explored!');
  effect(520,950);
  if (!reduced.matches) {
    button.animate([{translate:'-50% 0'},{translate:'-50% -11px'},{translate:'-50% 0'}],260);
    const reward = new Image();
    reward.src = icon(id);
    reward.alt = '';
    reward.className = 'prize';
    button.append(reward);
    reward.animate([{transform:'translateY(0) scale(.45)'},{transform:'translateY(-60px) scale(1.2)',offset:.6},{transform:'translateY(-90px)',opacity:0}],540);
    if (complete) {
      for (let i=0;i<30;i++) {
        const star = document.createElement('span');
        star.className = 'prize confetti';
        star.style.left = (i*37%100)+'%';
        star.textContent = '★';
        game.append(star);
        star.animate([{transform:'translateY(-20px)'},{transform:'translateY('+height+'px) rotate(360deg)'}],750+i*10);
      }
    }
  }
  pending = setTimeout(() => {
    cancelPending();
    openPanel(id, notes.join('  '));
  }, reduced.matches ? 0 : complete ? 1050 : 530);
}
document.querySelector('.reset').onclick = () => {
  cancelPending();
  keys.clear();
  visited.clear();
  footing = hitTarget = null;
  x = 10; y = vx = vy = score = 0; direction = 1;
  stops.forEach(b => { b.classList.remove('visited'); b.removeAttribute('aria-label'); });
  coins.forEach(c => c.image.hidden = false);
  byId('count').textContent = '0 / 5';
  byId('progress').textContent = '☆ 0 / 6';
  message('');
  effect(450,250);
};

// The player's feet sit at 17% above the ground. Measure each actual block
// so the jump reaches the higher row even on narrow touchscreens.
const sky = byId('scenery');
const scene = sky.getContext('2d');
const sprite = player.querySelector('canvas').getContext('2d');
const original = new Image();
original.src = 'me.png?v=portrait';
const jersey = new Image();
jersey.src = 'jersey.png';
function measure() {
  if (isPro()) return;
  width = game.clientWidth;
  height = game.clientHeight;
  unit = player.offsetWidth / 20;
  ground = height * .83;
  sky.width = Math.round(width / 2);
  sky.height = Math.round(height / 2);
  const standingOn = footing?.button;
  blocks = stops.map(button => {
    const brick = button.querySelector('.brick').getBoundingClientRect();
    const box = game.getBoundingClientRect();
    return {button, center:brick.left + brick.width/2 - box.left,
      half:brick.width/2, surface:ground - (brick.top-box.top-game.clientTop),
      gap:ground - (brick.bottom-box.top-game.clientTop) - 20*unit};
  });
  footing = blocks.find(b => b.button === standingOn) ?? null;
  if (footing) y = footing.surface;
  if (reduced.matches) scenery(0);
}
new ResizeObserver(measure).observe(game);
// Up passes through a platform. A stationary Space jump can strike its underside.
function jump(through = false) {
  if ((!footing && (y > 0 || vy > 0)) || pending || !blocks.length) return;
  const highest = Math.max(...blocks.map(b => b.surface));
  const fromBlock = Boolean(footing);
  const gap = highest - y;
  const peak = fromBlock ? Math.max(height * .095, gap + height * (gap > height * .12 ? .035 : .08))
                         : highest + height * .045;
  const overhead = blocks.find(b => Math.abs(b.center - x*width/100) <= b.half + unit*3);
  hitTarget = !through && !fromBlock && !keys.size ? overhead?.button : null;
  footing = null;
  vy = Math.sqrt(2*gravity()*peak);
  effect(270,640);
}
function gravity() { return height*3.7; }
function press(key) {
  if (key === 'ArrowUp' || key === 'Space') jump(key === 'ArrowUp');
  else {
    vx = key === 'ArrowRight' ? 12 : -12;
    keys.add(key);
  }
}
window.addEventListener('keydown', e => {
  if (dialog.open || isPro() || pending || e.altKey || e.ctrlKey || e.metaKey ||
      game.getBoundingClientRect().bottom < height*.6) return;
  const arrow = ['ArrowLeft','ArrowRight'].includes(e.code);
  if (!arrow && e.code !== 'ArrowUp' && e.target.closest('button, a, summary')) return;
  if (arrow || e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (e.repeat) return;
    if (arrow || e.code === 'ArrowUp') document.activeElement.blur();
    if (e.code === 'Enter') activate(stops[activeStop]);
    else press(e.code);
  }
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('contextmenu', e => e.preventDefault());
  button.onpointerdown = e => {
    button.setPointerCapture(e.pointerId);
    press(button.dataset.key);
  };
  button.onlostpointercapture = () => keys.delete(button.dataset.key);
  button.onclick = e => {
    if (e.detail !== 0) return;
    if (['Space','ArrowUp'].includes(button.dataset.key)) press(button.dataset.key);
    else x = Math.min(95,Math.max(5,x+(button.dataset.key==='ArrowLeft'?-3:3)));
  };
});

// Draw moving limbs and unlockable accessories over the original artwork.
function drawPlayer(t) {
  if (!original.naturalWidth) return;
  const motion = !reduced.matches;
  const grounded = y === 0 || Boolean(footing);
  const walking = Math.abs(vx) > 2 && grounded && motion;
  const step = walking ? Math.round(Math.sin(t/57)) : 0;
  const lift = motion && grounded && !walking && t%2900<950 ? 1 : 0;
  const outfit = score === coins.length && jersey.naturalWidth ? jersey : original;
  sprite.clearRect(0,0,40,56);
  sprite.imageSmoothingEnabled = false;
  const top = 16-lift;
  sprite.drawImage(outfit,0,0,32,35,4,top,32,35);
  // Animate each foot independently, keeping the planted foot at the brick edge.
  const stride = step*2;
  sprite.drawImage(outfit,8,34,8,6,12-stride,50-(step>0?2:0),8,6);
  sprite.drawImage(outfit,16,34,9,6,20+stride,50-(step<0||!grounded?2:0),9,6);
  function rect(color,...args) { sprite.fillStyle=color; sprite.fillRect(...args); }
  const ink = '#111321';
  if (motion && t%4050<135) {
    for (const col of [15,25]) {
      rect('#e9a675',col,top+14,4,3);
      rect(ink,col,top+16,4,1);
    }
  }
  if (visited.has('resume')) {
    const gold = '#ffd55b';
    rect(ink,8,top-3,24,6);
    rect('#202536',9,top-3,22,4);
    for (let row=-4;row<=4;row++) {
      const inset = Math.abs(row)*4;
      rect(ink,1+inset,top-5+row,38-2*inset,1);
      if (inset<16) rect(row<0?'#374056':'#202536',5+inset,top-5+row,30-2*inset,1);
    }
    rect(gold,4,top-5,2,10);
    rect(ink,3,top+4,4,6);
    rect(gold,4,top+4,2,5);
  }
  player.style.left = x+'%';
  player.style.transform = 'translateY('+(-y)+'px) scaleX('+direction+')';
}
function scenery(t) {
  const w=sky.width,h=sky.height, night=root.classList.contains('night');
  scene.clearRect(0,0,w,h);
  if (reduced.matches) return;
  function point(x,y,width,height,color) {
    scene.fillStyle = color;
    scene.fillRect(Math.round(x),Math.round(y),width,height);
  }
  for(let i=0;i<4;i++) {
    const a = (i*w*.32+t*.005)%(w+80)-70, b=h*(.04+(i%3)*.055);
    const fill=night?'#c8a2c844':'#fffcefaa';
    point(a,b,54,3,fill); point(a+9,b-4,35,4,fill); point(a+17,b-7,14,3,fill);
  }
  for(let i=0;i<35;i++) {
    const a=w*(.23+((i*31)%53)/100), b=h*(.68+(i%8)*.012);
    point(a+6*Math.sin(t/660+i),b,3+(i%9),1,night?'#efd9ff77':'#ffffffaa');
  }
  if(night) {
    for(let i=0;i<55;i++) {
      if(Math.sin(t/490+i)<.3) continue;
      point(w*(i*37%101)/101,h*(i*19%27)/100,2,2,'#fffdd8');
    }
    const shoot=t%13500;
    if(shoot<800) for(let j=0;j<14;j++) point(w*.63+shoot*.16-j*3,shoot*.073-j,3,1,'#fffacd');
  } else {
    for(let i=0;i<3;i++) {
      const a=(t*.027)%(w+120)-38-i*17, b=h*.28+Math.sin(t/600)*3+i*4;
      point(a,b,3,1,'#254166');
      const wing=Math.sin(t/130+i)>0?-1:1;
      point(a-3,b+wing,3,1,'#254166'); point(a+3,b+wing,3,1,'#254166');
    }
  }
}

function physics(dt) {
  const move = Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
  if (move) direction=move;
  vx += (move*33-vx)*Math.min(1,dt*19);
  x = Math.max(5,Math.min(95,x+vx*dt));
  const px = x*width/100, oldY=y;
  y = Math.max(0, y+vy*dt-gravity()*dt*dt/2);
  vy = y===0 ? 0 : vy-gravity()*dt;
  // Catch the feet as they cross a brick from above, including on slow frames.
  footing = null;
  if (vy <= 0) {
    hitTarget = null;
    for (const block of blocks) {
      if (oldY >= block.surface && y <= block.surface &&
          Math.abs(px-block.center) <= block.half + unit*3) {
        footing = block;
        y = block.surface;
        vy = 0;
        break;
      }
    }
  }
  let closest = Infinity;
  blocks.forEach(({center,half,gap,button},i) => {
    const distance=Math.abs(px-center);
    if(distance<closest) {closest=distance; activeStop=i;}
    if(hitTarget === button && !pending && y>oldY && oldY<=gap && y>=gap && distance<half+unit*4) {
      hitTarget = null;
      y=gap;
      vy=-40;
      activate(button);
    }
  });
  stops.forEach((button,i) => {
    button.classList.toggle('near', i===activeStop);
    button.classList.toggle('occupied', button === footing?.button);
  });
  for (const {position,image} of coins) {
    if (image.hidden || Math.abs(position-x)*width/100 > unit*7 || y>height*.055) continue;
    image.hidden=true;
    effect(760+score*100);
    byId('count').textContent=(++score)+' / 5';
    if (score===coins.length) message('★ My favorite team competing in the Champions League is Barcelona.');
  }
}
let painted = -100;
function frame(t) {
  const dt=Math.min(.033,(t-lastFrame)/1000);
  lastFrame=t;
  if (!isPro() && !dialog.open && blocks.length && scrollY<height+100) {
    physics(dt);
    drawPlayer(t);
    if(t-painted>50) {scenery(t); painted=t;}
  }
  requestAnimationFrame(frame);
}
mode();
requestAnimationFrame(frame);
