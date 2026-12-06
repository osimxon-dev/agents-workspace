/* Placeholder office for the room mockup. Original shapes drawn in code; the final art
   belongs to packages/assets (03) and the real renderer to packages/world (07).
   It only draws what it is given: positions and statuses come from room.js. */
(() => {
  const SPRITE_W = 18;
  const SPRITE_H = 25;
  const WALL = 46;

  /* h hair, s skin, e eye, c shirt, d shirt shade, p trousers, b shoes, g glasses, k cap */
  const BODY = [
    '....cccccccc....',
    '...cccccccccc...',
    '..cccccccccccc..',
    '..ccdccccccdcc..',
    '..ccdccccccdcc..',
    '..ssdccccccdss..',
    '....pppppppp....',
    '....pppppppp....',
    '....ppp..ppp....',
    '....ppp..ppp....',
    '....bbb..bbb....',
  ];
  const HEADS = {
    oqil: [
      '................', '.....hhhhhh.....', '....hhhhhhhh....', '...hhhhhhhhhh...', '...hssssssssh...',
      '...ssssssssss...', '...sggesgges....', '...ssssssssss...', '...hhhsssshhh...', '....hhhhhhhh....', '......ssss......', '................'],
    navo: [
      '................', '.....hhhhhh.....', '...hhhhhhhhhh...', '..hhhhhhhhhhhh..', '..hhhsssssshhh..',
      '..hhsssssssshh..', '..hhsesssseshh..', '..hhsssssssshh..', '..hhsssssssshh..', '..hhhsssssshhh..', '..hhh.ssss.hhh..', '..hh........hh..'],
    usta: [
      '................', '....kkkkkkkk....', '...kkkkkkkkkk...', '...kkkkkkkkkk...', '..kkkkkkkkkkkk..',
      '...ssssssssss...', '...ssessssess...', '...ssssssssss...', '...ssssssssss...', '....ssssssss....', '......ssss......', '................'],
    sinchi: [
      '......hhhh......', '......hhhh......', '....hhhhhhhh....', '...hhhhhhhhhh...', '...hhhsssshhh...',
      '...hssssssssh...', '...ssessssess...', '...ssssssssss...', '...ssssssssss...', '....ssssssss....', '......ssss......', '................'],
  };
  const LOOK = {
    oqil: { h: '#8d8f93', s: '#d9a67f', c: '#4f6f9f', d: '#3f5a84', p: '#3b4250' },
    navo: { h: '#3a2a26', s: '#e6b994', c: '#b9656b', d: '#9a5058', p: '#46404f' },
    usta: { h: '#2e2723', s: '#c48d63', c: '#5c8a63', d: '#48704f', p: '#4b4438', k: '#b9893d' },
    sinchi: { h: '#6a432b', s: '#e0ad86', c: '#8a73a6', d: '#70598c', p: '#3d4148' },
  };
  const COMMON = { e: '#241d1b', b: '#2a2724', g: '#2c3240' };
  const OUTLINE = '#221f1d';

  function paintSprite(canvas, id, { typing = false, seated = false } = {}) {
    canvas.width = SPRITE_W;
    canvas.height = SPRITE_H;
    const ctx = canvas.getContext('2d');
    const rows = [...HEADS[id], ...BODY];
    const colour = { ...COMMON, ...LOOK[id] };
    const at = (x, y) => rows[y]?.[x] ?? '.';
    for (let y = -1; y <= rows.length; y++) {
      for (let x = -1; x <= 16; x++) {
        const c = at(x, y);
        const edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== '.');
        if (c !== '.') ctx.fillStyle = colour[c] ?? OUTLINE;
        else if (edge) ctx.fillStyle = OUTLINE;
        else continue;
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    if (seated) { // hands resting on, or tapping, the keyboard
      ctx.fillStyle = colour.s;
      ctx.fillRect(3, typing ? 19 : 20, 2, 2);
      ctx.fillRect(13, typing ? 20 : 19, 2, 2);
    }
  }

  const ICONS = {
    thinking: ['.........', '.........', '.##.##.##', '.##.##.##', '.........'],
    working: ['##.......', '..##.....', '....#....', '..##.....', '##..#####'],
    talking: ['#########', '.........', '#######..', '.........', '#####....'],
    reviewing: ['..###....', '.#...#...', '.#...#...', '..####...', '.....##..', '......##.'],
    blocked: ['...##....', '...##....', '...##....', '.........', '...##....'],
  };
  const icon = (status) => `<svg viewBox="0 0 9 6" width="18" height="12" shape-rendering="crispEdges" aria-hidden="true">${
    ICONS[status].flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('')}</svg>`;

  /* Everything is laid out in art pixels, then scaled by a whole number. */
  function layout(width, height) {
    const scale = width >= 1500 ? 4 : width >= 820 ? 3 : 2;
    const w = Math.ceil(width / scale);
    const h = Math.ceil(height / scale);
    const dx = Math.min(Math.round(w * 0.25), 66);
    const cx = Math.round(w / 2);
    const mid = WALL + Math.round((h - WALL) / 2);
    const gap = Math.min(46, Math.round((h - WALL) * 0.2));
    const y1 = mid - gap + 4;
    const y2 = mid + gap + 4;
    const seat = { oqil: [cx - dx, y1], navo: [cx + dx, y1], usta: [cx - dx, y2], sinchi: [cx + dx, y2] };
    return { scale, w, h, cx, seat };
  }

  /* Seated bots sit behind their desk; a visitor stands beside the other bot's desk. */
  function spot(l, id, near) {
    if (!near) return { x: l.seat[id][0] - SPRITE_W / 2, y: l.seat[id][1] - 22, seated: true };
    const [x, y] = l.seat[near];
    const side = x < l.cx ? 1 : -1;
    return { x: x + side * 36 - SPRITE_W / 2, y: y - 12, seated: false };
  }

  function paintRoom(back, front, l, css) {
    const c = (name) => css.getPropertyValue(`--office-${name}`).trim();
    for (const cv of [back, front]) {
      cv.width = l.w;
      cv.height = l.h;
      Object.assign(cv.style, { width: l.w * l.scale + 'px', height: l.h * l.scale + 'px' });
    }
    const g = back.getContext('2d');
    const box = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

    box(g, 0, 0, l.w, l.h, c('floor'));
    for (let y = WALL, r = 0; y < l.h; y += 14, r++) { // floorboards
      box(g, 0, y, l.w, 1, c('seam'));
      for (let x = ((r * 41) % 110) + 6; x < l.w; x += 110) box(g, x, y, 1, 14, c('seam'));
    }
    box(g, 0, 0, l.w, WALL, c('wall'));
    box(g, 0, WALL - 5, l.w, 5, c('trim'));
    box(g, 0, WALL, l.w, 3, c('shade'));

    const win = (x) => {
      box(g, x - 1, 7, 38, 26, c('trim'));
      box(g, x + 1, 9, 34, 22, c('glass'));
      box(g, x + 17, 9, 2, 22, c('trim'));
    };
    win(l.seat.oqil[0] - 18);
    win(l.seat.navo[0] - 18);
    if (l.w > 260) { // shelf between the windows, only where it has room
      const x = l.cx - 22;
      box(g, x, 12, 44, 36, c('wood-dark'));
      for (let s = 0; s < 3; s++) {
        box(g, x + 2, 14 + s * 11, 40, 9, c('shade'));
        for (let b = 0; b < 8; b++) {
          const low = b % 3 === s ? 2 : 0;
          box(g, x + 4 + b * 5, 16 + s * 11 + low, 3, 7 - low, c(b % 2 ? 'book-a' : 'book-b'));
        }
      }
    }
    const plant = (x, y) => {
      box(g, x - 7, y - 18, 6, 10, c('leaf'));
      box(g, x + 1, y - 18, 6, 10, c('leaf'));
      box(g, x - 4, y - 23, 8, 14, c('leaf-light'));
      box(g, x - 5, y - 9, 10, 9, c('pot'));
      box(g, x - 5, y - 9, 10, 2, c('wood-dark'));
      box(g, x - 6, y, 12, 2, c('shade'));
    };
    plant(13, WALL + 22);
    if (l.w > 260) plant(l.w - 14, WALL + 22);

    // a rug ties the four desks into one team area
    const [left, top] = l.seat.oqil;
    const [right, bottom] = l.seat.sinchi;
    const rugX = left - 36, rugY = top - 14, rugW = right - left + 72, rugH = bottom - top + 48;
    box(g, rugX, rugY, rugW, rugH, c('rug-edge'));
    box(g, rugX + 3, rugY + 3, rugW - 6, rugH - 6, c('rug'));

    for (const [x, y] of Object.values(l.seat)) { // chairs
      box(g, x - 10, y - 13, 20, 15, c('chair'));
    }

    const f = front.getContext('2d');
    f.clearRect(0, 0, l.w, l.h);
    for (const [x, y] of Object.values(l.seat)) {
      box(f, x - 26, y + 22, 52, 3, c('shade'));
      box(f, x - 25, y, 50, 9, c('wood'));
      box(f, x - 25, y, 50, 1, c('wood-light'));
      box(f, x - 25, y + 9, 50, 11, c('wood-dark'));
      box(f, x - 25, y + 20, 4, 4, c('wood-dark'));
      box(f, x + 21, y + 20, 4, 4, c('wood-dark'));
      box(f, x - 6, y - 2, 12, 8, c('laptop'));
      box(f, x - 1, y + 1, 2, 2, c('wall'));
      box(f, x - 20, y + 2, 8, 4, c('paper'));
      box(f, x + 14, y - 1, 4, 5, c('pot'));
    }
  }

  window.AgentLoungeOffice = { SPRITE_W, SPRITE_H, layout, spot, paintRoom, paintSprite, icon };
})();
