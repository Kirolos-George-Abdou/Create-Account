/* ==========================================================
   Registration form
   1) Form logic: validation, strength meter, password peek, user list
   2) Animated 3D background that chases the cursor
   ========================================================== */

/* ---------- 1) Form logic ---------- */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const form = $('regForm');
  const successEl = $('success');
  const usersEl = $('users');
  const countEl = $('count');
  const emptyNote = $('emptyNote');
  const submitBtn = $('submitBtn');
  const toggleBtn = $('togglePassword');
  const strengthEl = $('strength');
  const strengthBox = $('strengthBox');
  const meterEl = $('meter');

  const fields = {
    fullName: $('fullName'),
    email: $('email'),
    password: $('password'),
    confirmPassword: $('confirmPassword'),
    terms: $('terms')
  };
  const names = Object.keys(fields);
  const hintedNames = ['fullName', 'email', 'password', 'confirmPassword'];

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const NAME_RE = /^[\p{L}\p{M} ]+$/u;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const UPPER_RE = /\p{Lu}/u;
  const DIGIT_RE = /\d/;
  const SPECIAL_RE = /[^\p{L}\p{N}]/u;

  const errorOf = (name) => $(name + '-error');

  const joinList = (items) =>
    items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];

  /* ----- validators: return '' when valid, otherwise the message ----- */
  const validators = {
    fullName(value) {
      const v = value.trim();
      if (!v) return 'Please enter your full name.';
      if (v.length < 3) return 'Your name needs at least 3 characters.';
      if (!NAME_RE.test(v)) return 'Use letters and spaces only, with no numbers or symbols.';
      return '';
    },
    email(value) {
      // Checked exactly as typed (no trim): any space makes the email invalid
      if (!value) return 'Please enter your email address.';
      if (!EMAIL_RE.test(value)) return 'Enter a valid email, like name@domain.com.';
      return '';
    },
    password(value) {
      if (!value) return 'Please create a password.';
      const missing = [];
      if (value.length < 8) missing.push('8 or more characters');
      if (!UPPER_RE.test(value)) missing.push('an uppercase letter');
      if (!DIGIT_RE.test(value)) missing.push('a number');
      return missing.length ? 'Still needed: ' + joinList(missing) + '.' : '';
    },
    confirmPassword(value) {
      if (!value) return 'Please confirm your password.';
      if (value !== fields.password.value) return 'The passwords do not match.';
      return '';
    },
    terms() {
      return fields.terms.checked ? '' : 'Please accept the terms to continue.';
    }
  };

  function setError(name, message) {
    errorOf(name).textContent = message;
    fields[name].classList.toggle('invalid', Boolean(message));
    fields[name].setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validateField(name) {
    const message = name === 'terms' ? validators.terms() : validators[name](fields[name].value);
    setError(name, message);
    return message === '';
  }

  function clearAllErrors() {
    names.forEach((name) => setError(name, ''));
  }

  /* ----- live checklist inside the hover hints ----- */
  const ruleChecks = {
    fullName(v) {
      const t = v.trim();
      return { len: t.length >= 3, chars: t.length > 0 && NAME_RE.test(t) };
    },
    email(v) {
      const t = v.trim();
      return {
        at: (t.match(/@/g) || []).length === 1 && !/\s/.test(t),
        dot: /@[^\s@]+\.[^\s@]+$/.test(t)
      };
    },
    password(v) {
      return {
        len: v.length >= 8,
        upper: UPPER_RE.test(v),
        digit: DIGIT_RE.test(v),
        special: SPECIAL_RE.test(v)
      };
    },
    confirmPassword(v) {
      return { match: v.length > 0 && v === fields.password.value };
    }
  };

  function refreshRules(name) {
    const hint = $(name + '-hint');
    if (!hint || !ruleChecks[name]) return;
    const result = ruleChecks[name](fields[name].value);
    hint.querySelectorAll('[data-rule]').forEach((el) => {
      el.classList.toggle('ok', Boolean(result[el.dataset.rule]));
    });
  }

  /* ----- password strength ----- */
  function strengthScore(pw) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (UPPER_RE.test(pw)) score++;
    if (DIGIT_RE.test(pw)) score++;
    if (SPECIAL_RE.test(pw)) score++;
    return score;
  }

  function resetStrength() {
    strengthEl.textContent = '';
    strengthBox.dataset.tone = 'none';
    meterEl.dataset.level = '0';
  }

  // Label comes only from the four rules in strengthScore():
  // 0-1 Weak, 2-3 Medium, 4 Strong. Empty field shows nothing.
  function updateStrength() {
    const pw = fields.password.value;
    if (!pw) {
      resetStrength();
      return;
    }
    const score = strengthScore(pw);
    const label = score >= 4 ? 'Strong' : score >= 2 ? 'Medium' : 'Weak';
    strengthEl.textContent = label;
    strengthBox.dataset.tone = label.toLowerCase();
    meterEl.dataset.level = String(Math.max(score, 1));
  }

  /* ----- input listeners ----- */
  names.forEach((name) => {
    const el = fields[name];
    const eventName = name === 'terms' ? 'change' : 'input';

    el.addEventListener(eventName, () => {
      if (name === 'password') {
        updateStrength();
        refreshRules('confirmPassword');
        if (errorOf('confirmPassword').textContent) validateField('confirmPassword');
      }
      if (hintedNames.includes(name)) refreshRules(name);
      if (errorOf(name).textContent) validateField(name);
    });
  });

  /* ----- show / hide password: click to toggle, or hold to peek ----- */
  const isRevealed = () => fields.password.type === 'text';

  function setRevealed(show) {
    fields.password.type = show ? 'text' : 'password';
    toggleBtn.classList.toggle('is-visible', show);
    toggleBtn.setAttribute('aria-pressed', String(show));
    toggleBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  }

  const HOLD_MS = 320;
  let press = null;

  toggleBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (press) clearTimeout(press.timer);
    press = { from: isRevealed(), held: false, released: false, skipClick: false, timer: 0 };
    if (!press.from) setRevealed(true);
    const current = press;
    current.timer = setTimeout(() => { current.held = true; }, HOLD_MS);
  });

  toggleBtn.addEventListener('pointerup', () => {
    if (!press) return;
    clearTimeout(press.timer);
    press.released = true;
    if (press.held && !press.from) {
      setRevealed(false);
      press.skipClick = true;
    }
  });

  const cancelPress = () => {
    if (!press || press.released) return;
    clearTimeout(press.timer);
    if (!press.from) setRevealed(false);
    press = null;
  };
  toggleBtn.addEventListener('pointerleave', cancelPress);
  toggleBtn.addEventListener('pointercancel', cancelPress);
  toggleBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  toggleBtn.addEventListener('click', () => {
    const p = press;
    press = null;
    if (p && p.released) {
      if (p.skipClick) return;
      setRevealed(!p.from);
    } else {
      setRevealed(!isRevealed());
    }
  });

  /* ----- press / shake feedback on buttons ----- */
  function restartClass(el, className) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  document.querySelectorAll('.btn').forEach((btn) => {
    btn.addEventListener('pointerdown', () => restartClass(btn, 'pulse'));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') restartClass(btn, 'pulse');
    });
    btn.addEventListener('animationend', (e) => {
      if (e.animationName === 'burst') btn.classList.remove('pulse');
      if (e.animationName === 'shake') btn.classList.remove('shake');
    });
  });

  /* ----- registered users list ----- */
  function addUser(name, email) {
    const li = document.createElement('li');
    li.dataset.initial = (Array.from(name)[0] || '?').toUpperCase();
    li.className = 'is-new';

    const info = document.createElement('div');
    info.className = 'u-info';
    const nameEl = document.createElement('strong');
    nameEl.className = 'u-name';
    nameEl.textContent = name;
    const emailEl = document.createElement('span');
    emailEl.className = 'u-email';
    emailEl.textContent = email;
    info.append(nameEl, document.createTextNode(' '), emailEl);

    li.append(info);
    usersEl.append(li);

    countEl.textContent = String(usersEl.children.length);
    emptyNote.hidden = true;

    li.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  }

  /* ----- submit ----- */
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    successEl.textContent = '';

    // Check every field each time so several errors can show together
    const results = names.map((name) => ({ name, ok: validateField(name) }));
    const firstBad = results.find((r) => !r.ok);

    if (firstBad) {
      restartClass(submitBtn, 'shake');
      if (window.innerWidth >= 1040 && firstBad.name !== 'terms') fields[firstBad.name].focus();
      return;
    }

    const fullName = fields.fullName.value.trim().replace(/\s+/g, ' ');
    const email = fields.email.value.trim();
    const firstName = fullName.split(' ')[0];

    clearAllErrors();
    successEl.textContent = 'Registration successful! Welcome aboard, ' + firstName + '.';
    addUser(fullName, email);

    form.reset();
    setRevealed(false);
    resetStrength();
    hintedNames.forEach(refreshRules);

    window.dispatchEvent(new CustomEvent('regform:success'));
  });
})();

/* ---------- 2) Tiny glowing orbs that follow the cursor ---------- */
(() => {
  'use strict';

  const canvas = document.getElementById('scene');
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  if (!ctx) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  const FOCAL = 600;
  const HUES = [174, 226, 264, 202];
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ----- pre-rendered glossy sphere sprites (one per hue) ----- */
  const SPRITE = 64;
  const BODY = 0.34; // sphere radius as a fraction of the sprite width
  const sprites = HUES.map((h) => {
    const c = document.createElement('canvas');
    c.width = SPRITE;
    c.height = SPRITE;
    const g = c.getContext('2d');
    const r = SPRITE / 2;

    const glow = g.createRadialGradient(r, r, r * 0.3, r, r, r);
    glow.addColorStop(0, 'hsla(' + h + ',85%,66%,0.5)');
    glow.addColorStop(1, 'hsla(' + h + ',85%,66%,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, SPRITE, SPRITE);

    const body = g.createRadialGradient(r * 0.84, r * 0.78, r * 0.03, r, r, SPRITE * BODY);
    body.addColorStop(0, 'hsl(' + h + ',90%,94%)');
    body.addColorStop(0.45, 'hsl(' + h + ',80%,67%)');
    body.addColorStop(1, 'hsl(' + h + ',70%,34%)');
    g.fillStyle = body;
    g.beginPath();
    g.arc(r, r, SPRITE * BODY, 0, TAU);
    g.fill();
    return c;
  });

  /* ----- canvas size ----- */
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = 1;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (reduceMotion) draw();
  }

  /* ----- orbs ----- */
  function makeOrb(i) {
    const k = rand(4, 16);
    const hx = Math.random();
    const hy = Math.random();
    return {
      hue: i % HUES.length,
      hx,
      hy,
      x: hx * W,
      y: hy * H,
      z: rand(-120, 420),
      vx: 0,
      vy: 0,
      r: rand(1.8, 5),
      k,
      damp: 2 * Math.sqrt(k) * rand(0.5, 0.9),
      trail: rand(20, 200),
      orbitR: rand(20, 270),
      orbitA: rand(0, TAU),
      orbitS: rand(0.5, 1.6) * (Math.random() < 0.5 ? -1 : 1),
      driftR: rand(8, 34),
      driftS: rand(0.1, 0.35),
      phase: rand(0, TAU),
      twinkle: rand(0, TAU),
      twinkleS: rand(0.6, 2)
    };
  }

  const orbs = Array.from({ length: W < 600 ? 60 : 110 }, (_, i) => makeOrb(i));

  /* ----- cursor tracking ----- */
  const mouse = { x: W / 2, y: H / 2, vx: 0, vy: 0, dx: 0, dy: 0, t: performance.now(), present: false };
  let chase = 0;
  let pulse = 0;
  let settled = false; // true while the person is working on the form

  window.addEventListener('pointermove', (e) => {
    const now = performance.now();
    const dt = Math.max(1, now - mouse.t);
    const clamp = (n) => Math.max(-3000, Math.min(3000, n));
    mouse.vx += (clamp((e.clientX - mouse.x) / dt * 1000) - mouse.vx) * 0.35;
    mouse.vy += (clamp((e.clientY - mouse.y) / dt * 1000) - mouse.vy) * 0.35;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.t = now;
    mouse.present = true;
  }, { passive: true });

  document.documentElement.addEventListener('mouseleave', () => { mouse.present = false; });
  window.addEventListener('blur', () => { mouse.present = false; });

  // Clicking anything inside a card (fields, icons, checkbox, buttons) sends the orbs home.
  // Clicking the empty background lets them follow the cursor again.
  document.addEventListener('pointerdown', (e) => {
    settled = Boolean(e.target && e.target.closest && e.target.closest('.card'));
  });
  document.addEventListener('focusin', (e) => {
    if (e.target && e.target.closest && e.target.closest('.card')) settled = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') settled = false;
  });

  window.addEventListener('regform:success', () => {
    pulse = 1;
    orbs.forEach((o) => {
      const a = rand(0, TAU);
      const power = rand(150, 520);
      o.vx += Math.cos(a) * power;
      o.vy += Math.sin(a) * power;
    });
  });

  /* ----- simulation ----- */
  function step(dt, time) {
    const idle = performance.now() - mouse.t;

    if (idle > 90) {
      const decay = Math.exp(-dt * 6);
      mouse.vx *= decay;
      mouse.vy *= decay;
    }
    const speed = Math.hypot(mouse.vx, mouse.vy);
    if (speed > 25) {
      const f = Math.min(1, dt * 6);
      mouse.dx += (mouse.vx / speed - mouse.dx) * f;
      mouse.dy += (mouse.vy / speed - mouse.dy) * f;
    }

    const wantChase = !settled && mouse.present && idle < 2600 ? 1 : 0;
    const rate = settled ? 3 : wantChase ? 4 : 1.1;
    chase += (wantChase - chase) * Math.min(1, dt * rate);
    pulse = Math.max(0, pulse - dt * 0.9);

    orbs.forEach((o) => {
      const t = time * o.driftS + o.phase;
      const hx = o.hx * W + Math.cos(t) * o.driftR;
      const hy = o.hy * H + Math.sin(t * 1.3) * o.driftR;

      o.orbitA += o.orbitS * dt;
      const tx = mouse.x - mouse.dx * o.trail + Math.cos(o.orbitA) * o.orbitR;
      const ty = mouse.y - mouse.dy * o.trail + Math.sin(o.orbitA) * o.orbitR;

      const targetX = hx + (tx - hx) * chase;
      const targetY = hy + (ty - hy) * chase;

      o.vx += ((targetX - o.x) * o.k - o.vx * o.damp) * dt;
      o.vy += ((targetY - o.y) * o.k - o.vy * o.damp) * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
    });
  }

  /* ----- drawing ----- */
  function draw(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (chase > 0.04) {
      const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 150);
      g.addColorStop(0, 'rgba(139,155,255,' + 0.09 * chase + ')');
      g.addColorStop(1, 'rgba(139,155,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mouse.x - 150, mouse.y - 150, 300, 300);
    }

    const t = time || 0;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      const k0 = FOCAL / (FOCAL + o.z);
      const D = (o.r * k0 * (1 + pulse * 0.7)) / BODY;
      const sp = Math.hypot(o.vx, o.vy);
      const stretch = 1 + Math.min(sp / 700, 1.1);
      const ang = Math.atan2(o.vy, o.vx);
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const depthAlpha = Math.max(0.35, Math.min(1, 1.1 - o.z / 700));
      const tw = 0.62 + 0.38 * Math.sin(t * o.twinkleS + o.twinkle);

      ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, o.x * dpr, o.y * dpr);
      ctx.globalAlpha = depthAlpha * tw;
      ctx.drawImage(sprites[o.hue], (-D * stretch) / 2, -D / 2, D * stretch, D);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ----- main loop ----- */
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.033, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    step(dt, ts / 1000);
    draw(ts / 1000);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();

  if (reduceMotion) {
    draw(0);
  } else {
    requestAnimationFrame(frame);
  }
})();
