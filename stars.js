// VERSION 7 (bubbly box that fits its text). If your repo copy of stars.js does not start with this line, it is an OLD file.
// ===== stars.js : pixel night sky (stars, sparkles, moon, meteor showers) =====
(function () {

  /* ---------- SETTINGS: change these numbers to adjust the sky ---------- */
  var STAR_COUNT       = 130;   // how many stars
  var PIXEL            = 3;     // size of one star pixel
  var TWINKLE_SLOW     = 1;     // bigger = slower twinkle (try 0.5 for faster, 2 for slower)
  var BLUE_CHANCE      = 0.12;  // share of stars that are blue
  var RED_CHANCE       = 0.07;  // share of stars that are red

  var SPARKLE_COUNT    = 8;     // how many big sparkle stars (4-point stars with a soft glow)
  var SPARKLE_SIZE     = [2, 4]; // length of a sparkle's points in pixels (min, max)

  var SHOW_MOON        = true;
  var MOON_PIXEL       = 3;     // size of one moon pixel (bigger = bigger moon)

  var SHOW_METEORS     = true;
  var FIRST_SHOWER_IN  = 6;     // seconds until the first shower
  var SHOWER_EVERY     = [25, 45]; // wait between showers (min, max seconds)
  var METEORS_PER_SHOWER = [4, 7]; // how many meteors in one shower

  /* SCROLLING SKY: the background moves a little as you scroll, like looking out of a moving window */
  var HIDE_SCROLLBAR   = true;  // true = remove the scroll bar on the right (scrolling still works) on every page
  var PARALLAX         = true;  // true = sky moves when you scroll, false = sky stays still
  var STAR_PARALLAX    = [0.1, 0.5]; // how far stars move per scroll (small = far away, slow; big = close, faster)
  var MOON_PARALLAX    = 0.3;   // moon speed (1 = same speed as the page text)

  /* ---------- colors (red, green, blue) ---------- */
  var WHITE = [255, 255, 255], BLUE = [120, 170, 255], RED = [255, 110, 110];

  if (HIDE_SCROLLBAR) {         // same page width on every page, so nothing shifts left or right
    var sb = document.createElement("style");
    sb.textContent = "html{scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}";
    document.head.appendChild(sb);
  }

  var canvas = document.getElementById("stars");
  var ctx = canvas.getContext("2d");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var stars = [], meteors = [], moonSprite, sparkles = [], nextShower, lastTime = 0, clock = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function snap(v) { return Math.floor(v / PIXEL) * PIXEL; }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  /* ---------- stars ---------- */
  function makeStars() {
    stars = [];
    for (var i = 0; i < STAR_COUNT; i++) {
      var r = Math.random();
      stars.push({
        x: snap(rand(0, canvas.width)),
        y: snap(rand(0, canvas.height)),
        color: r < RED_CHANCE ? RED : r < RED_CHANCE + BLUE_CHANCE ? BLUE : WHITE,
        depth: rand(STAR_PARALLAX[0], STAR_PARALLAX[1]),   // how much this star moves when you scroll
        phase: rand(0, Math.PI * 2),
        speed: rand(0.5, 1.1) / TWINKLE_SLOW   // radians per second (slow and calm)
      });
    }
  }

  /* ---------- sparkle stars: bigger 4-point stars with a soft glow ---------- */
  function makeSparkles() {
    sparkles = [];
    for (var i = 0; i < SPARKLE_COUNT; i++) {
      sparkles.push({
        x: snap(rand(30, canvas.width - 30)),
        y: snap(rand(0, canvas.height)),
        arm: Math.round(rand(SPARKLE_SIZE[0], SPARKLE_SIZE[1])),            // length of the 4 points
        glow: Math.random() < 0.7 ? [150, 200, 255] : [255, 190, 190],      // soft blue (mostly) or pink glow
        depth: rand(STAR_PARALLAX[0], STAR_PARALLAX[1]),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.35, 0.7) / TWINKLE_SLOW
      });
    }
  }

  function drawSparkle(x, y, arm, glow, a) {
    var P = PIXEL;
    ctx.fillStyle = rgba(glow, a * 0.35);                                    // soft glow around the center
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { ctx.fillRect(x + d[0] * P, y + d[1] * P, P, P); });
    for (var k = 1; k <= arm; k++) {                                         // the 4 points, fading toward the tips
      ctx.fillStyle = rgba(k <= 2 ? WHITE : glow, a * (1 - (k - 1) / (arm + 1)));
      ctx.fillRect(x + k * P, y, P, P); ctx.fillRect(x - k * P, y, P, P);
      ctx.fillRect(x, y + k * P, P, P); ctx.fillRect(x, y - k * P, P, P);
    }
    ctx.fillStyle = rgba(WHITE, a);                                          // bright center
    ctx.fillRect(x, y, P, P);
  }

  /* ---------- moon: round pixel art drawn once onto a small hidden canvas ---------- */
  function makeMoon() {
    var R = 15, size = R * 2 + 1;                          // R = moon radius in moon pixels (bigger = rounder)
    var c = document.createElement("canvas");
    c.width = c.height = size * MOON_PIXEL;
    var g = c.getContext("2d");
    var sc = R / 13;                                       // crater positions scale with the moon size
    var craters = [[-5, -4, 3], [4, -7, 2], [3, 3, 4], [-7, 4, 2], [8, -1, 2], [-2, 9, 1], [-9, -1, 1]] // x, y, radius
      .map(function (k) { return [k[0] * sc, k[1] * sc, k[2] * sc]; });
    for (var y = -R; y <= R; y++) {
      for (var x = -R; x <= R; x++) {
        if (x * x + y * y > R * R - R) continue;            // outside the circle (also trims single-pixel tips so it looks round)
        var color = [236, 233, 215];                         // light moon (original colour)
        var inShadow = (x - 3) * (x - 3) + (y + 2) * (y + 2) > (R + 1) * (R + 1); // thin dark edge, bottom-left
        if (inShadow) color = [92, 94, 112];
        craters.forEach(function (k) {
          var d = (x - k[0]) * (x - k[0]) + (y - k[1]) * (y - k[1]);
          if (d <= k[2] * k[2]) color = inShadow ? [72, 74, 92] : (d <= (k[2] - 1) * (k[2] - 1) ? [196, 193, 178] : [214, 211, 194]);
        });
        g.fillStyle = "rgb(" + color.join(",") + ")";
        g.fillRect((x + R) * MOON_PIXEL, (y + R) * MOON_PIXEL, MOON_PIXEL, MOON_PIXEL);
      }
    }
    moonSprite = c;
  }

  /* ---------- meteors ---------- */
  function startShower() {
    var n = Math.round(rand(METEORS_PER_SHOWER[0], METEORS_PER_SHOWER[1]));
    for (var i = 0; i < n; i++) {
      meteors.push({
        x: rand(canvas.width * 0.25, canvas.width * 1.1),
        y: rand(-60, canvas.height * 0.3),
        vx: -rand(380, 520), vy: rand(220, 300),   // fly down and to the left
        delay: i * rand(0.15, 0.6),                  // staggered start
        life: 0
      });
    }
    nextShower = clock + rand(SHOWER_EVERY[0], SHOWER_EVERY[1]);
  }

  function drawMeteors(dt) {
    meteors = meteors.filter(function (m) { return m.life < 2.2 && m.x > -200 && m.y < canvas.height + 200; });
    meteors.forEach(function (m) {
      if (m.delay > 0) { m.delay -= dt; return; }
      m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
      for (var i = 0; i < 14; i++) {                // head + fading trail
        var tx = snap(m.x - m.vx * i * 0.012), ty = snap(m.y - m.vy * i * 0.012);
        ctx.fillStyle = rgba(i < 2 ? [255, 255, 255] : [170, 200, 255], (1 - i / 14) * 0.85);
        ctx.fillRect(tx, ty, PIXEL, PIXEL);
      }
    });
  }

  /* ---------- draw loop ---------- */
  function placeScenery(scroll) {
    // moon: top right.  (change the 0.82 / 0.14 to move it)
    return {
      moonX: Math.round(canvas.width * 0.82 - moonSprite.width / 2),
      moonY: Math.round(canvas.height * 0.14 - scroll * MOON_PARALLAX)
    };
  }

  function draw(time) {
    var dt = Math.min((time - lastTime) / 1000 || 0, 0.1);
    lastTime = time; clock += dt;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var scroll = (still || !PARALLAX) ? 0 : window.scrollY;   // how far the page is scrolled
    var p = placeScenery(scroll);


    stars.forEach(function (s) {
      s.phase += s.speed * dt;
      var glow = still ? 0.7 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.phase)); // smooth fade between dim and bright
      // stars wrap around the screen, so the sky never runs out however long the page is
      var sy = snap(((s.y - scroll * s.depth) % canvas.height + canvas.height) % canvas.height);
      ctx.fillStyle = rgba(s.color, Math.min(1, glow * (0.5 + s.depth)));   // far stars are dimmer
      ctx.fillRect(s.x, sy, PIXEL, PIXEL);
    });

    sparkles.forEach(function (s) {
      s.phase += s.speed * dt;
      var a = still ? 0.9 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(s.phase));   // slow, gentle pulse
      var sy = snap(((s.y - scroll * s.depth) % canvas.height + canvas.height) % canvas.height);
      drawSparkle(s.x, sy, s.arm, s.glow, a);
    });

    if (SHOW_MOON) { ctx.globalAlpha = 0.92; ctx.drawImage(moonSprite, p.moonX, p.moonY); ctx.globalAlpha = 1; }

    if (SHOW_METEORS && !still) {
      if (clock >= nextShower) startShower();
      drawMeteors(dt);
    }
    if (!still) requestAnimationFrame(draw);
  }

  function setup() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    makeStars();
    makeSparkles();
    if (still) draw(0);
  }

  makeMoon();
  nextShower = FIRST_SHOWER_IN;
  setup();
  window.addEventListener("resize", setup);
  if (!still) requestAnimationFrame(draw);
})();


// ===== RANDOM STAR OF THE DAY =====
// Hover the logo (top left) to see today's star. It is the same star for every visitor all day,
// and changes once a day (at midnight UTC). Refreshing or clicking does not change it.
(function () {

  /* ---------- SETTINGS ---------- */
  var LOGO_LABEL = "random star of the day";   // CHANGE: the permanent logo text (top left)
  var LOGO_FONT = "Orbitron";                  // CHANGE: logo font (any Google Font name, like "Press Start 2P")
  var LOGO_FONT_SIZE = "15px";                 // logo text size
  var BOX_ROUNDNESS = "16px";                  // CHANGE: how bubbly the corners are (0px = square, 24px = very round)
  var BOX_TEXT_SIZE = "11px";                  // CHANGE: size of the words inside the box
  var BOX_OPACITY = 0.4;                       // CHANGE: box background, 0 = see-through, 1 = solid black
  var HEADER_SPACE = "46px";                   // CHANGE: space under the top bar so the box never covers your name
  var CARD_TITLE_SYMBOL = "\u2605";            // CHANGE: little symbol before the star name

  /* ---------- STAR LIST ----------
     Real stars near Earth. To add one, copy a line and fill in:
     name, type (spectral class), ra (hours), dec (degrees), dist (light-years).
     Numbers are rounded, so treat them as approximate. */
  var STARS = [
    { name: "Proxima Centauri",     type: "M5.5",     ra: 14.495, dec: -62.68, dist: 4.25 },
    { name: "Alpha Centauri A & B", type: "G2 + K1",  ra: 14.660, dec: -60.84, dist: 4.37 },
    { name: "Barnard's Star",       type: "M4",       ra: 17.963, dec:   4.69, dist: 5.96 },
    { name: "Wolf 359",             type: "M6",       ra: 10.941, dec:   7.01, dist: 7.86 },
    { name: "Lalande 21185",        type: "M2",       ra: 11.056, dec:  35.97, dist: 8.31 },
    { name: "Sirius",               type: "A1",       ra:  6.752, dec: -16.72, dist: 8.60 },
    { name: "Luyten 726-8",         type: "M5.5 + M6",ra:  1.650, dec: -17.95, dist: 8.73 },
    { name: "Ross 154",             type: "M3.5",     ra: 18.830, dec: -23.84, dist: 9.69 },
    { name: "Ross 248",             type: "M5.5",     ra: 23.698, dec:  44.18, dist: 10.31 },
    { name: "Epsilon Eridani",      type: "K2",       ra:  3.549, dec:  -9.46, dist: 10.47 },
    { name: "Lacaille 9352",        type: "M0.5",     ra: 23.098, dec: -35.85, dist: 10.72 },
    { name: "Ross 128",             type: "M4",       ra: 11.796, dec:   0.80, dist: 11.01 },
    { name: "61 Cygni",             type: "K5 + K7",  ra: 21.115, dec:  38.75, dist: 11.40 },
    { name: "Procyon",              type: "F5",       ra:  7.655, dec:   5.23, dist: 11.46 },
    { name: "Struve 2398",          type: "M3 + M3.5",ra: 18.713, dec:  59.63, dist: 11.50 },
    { name: "Groombridge 34",       type: "M1.5 + M3.5", ra: 0.306, dec: 44.02, dist: 11.62 },
    { name: "Epsilon Indi",         type: "K5",       ra: 22.056, dec: -56.79, dist: 11.87 },
    { name: "Tau Ceti",             type: "G8",       ra:  1.734, dec: -15.94, dist: 11.91 },
    { name: "Gliese 1061",          type: "M5.5",     ra:  3.600, dec: -44.51, dist: 12.0 },
    { name: "YZ Ceti",              type: "M4.5",     ra:  1.209, dec: -16.99, dist: 12.1 },
    { name: "Luyten's Star",        type: "M3.5",     ra:  7.457, dec:   5.45, dist: 12.35 },
    { name: "Teegarden's Star",     type: "M7",       ra:  2.884, dec:  16.88, dist: 12.5 },
    { name: "Kapteyn's Star",       type: "M1.5",     ra:  5.195, dec: -45.02, dist: 12.83 },
    { name: "Wolf 1061",            type: "M3",       ra: 16.505, dec: -12.66, dist: 14.0 },
    { name: "Altair",               type: "A7",       ra: 19.846, dec:   8.87, dist: 16.7 },
    { name: "Vega",                 type: "A0",       ra: 18.616, dec:  38.78, dist: 25.0 },
    { name: "Fomalhaut",            type: "A3",       ra: 22.961, dec: -29.62, dist: 25.1 },
    { name: "Pollux",               type: "K0",       ra:  7.755, dec:  28.03, dist: 33.8 },
    { name: "Arcturus",             type: "K1.5",     ra: 14.261, dec:  19.18, dist: 36.7 },
    { name: "TRAPPIST-1",           type: "M8",       ra: 23.108, dec:  -5.04, dist: 40.7 },
    { name: "Capella",              type: "G8 + G0",  ra:  5.278, dec:  46.00, dist: 42.9 }
  ];

  var KM_PER_LY_TRILLIONS = 9.4607; // 1 light-year = 9.4607 trillion km

  var logo = document.querySelector(".logo");
  if (!logo) return;

  /* ---------- today's star: same for everyone, changes once a day ---------- */
  function seeded(seed) {                    // tiny random generator: same seed = same "random" numbers for everyone
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(cycle) {                 // all stars in a fixed random order for one cycle
    var rnd = seeded(cycle * 9973 + 12345), a = STARS.map(function (_, i) { return i; });
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function todaysIndex() {
    var n = STARS.length, day = Math.floor(Date.now() / 86400000);   // days since 1970 (UTC)
    var cycle = Math.floor(day / n), pos = day % n, a = [], prevLast = -1;
    for (var c = 0; c <= cycle; c++) {       // every star shows once before any repeats
      a = shuffled(c);
      if (a[0] === prevLast) { var t = a[0]; a[0] = a[1]; a[1] = t; } // never the same star two days in a row
      prevLast = a[n - 1];
    }
    return a[pos];
  }

  /* ---------- fonts and look (added here so you only edit this file) ---------- */
  var fontLink = document.createElement("link");
  fontLink.rel = "stylesheet";
  fontLink.href = "https://fonts.googleapis.com/css2?family=" + LOGO_FONT.replace(/ /g, "+") + ":wght@700&display=swap";
  document.head.appendChild(fontLink);

  var css = document.createElement("style");
  css.textContent =
    ".logo{cursor:pointer;font-family:'" + LOGO_FONT + "',sans-serif;font-size:" + LOGO_FONT_SIZE + "}" +
    "header{flex-wrap:wrap;gap:8px 20px;padding-bottom:" + HEADER_SPACE + "}" +
    ".star-wrap{position:relative;display:inline-block}" +
    ".star-wrap .arrow{font-size:.8em;margin-left:2px}" +
    ".star-card{position:absolute;top:100%;left:0;z-index:5;margin-top:6px;padding:9px 15px;width:max-content;max-width:calc(100vw - 48px);" +
      "border-radius:" + BOX_ROUNDNESS + ";border:1px solid rgba(255,255,255,.18);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);background:rgba(0,0,0," + BOX_OPACITY + ");font-size:" + BOX_TEXT_SIZE + ";line-height:1.4;display:none}" +
    ".star-card.open{display:block}" +
    ".star-card::before{content:'';position:absolute;left:0;right:0;top:-8px;height:8px}" + /* keeps hover alive between logo and box */
    ".star-card .name{font-weight:700;margin-bottom:2px}" +
    ".star-card .coords{display:flex;flex-wrap:wrap;gap:0 12px}" +
    ".star-card .muted{color:var(--muted)}";
  document.head.appendChild(css);

  /* wrap the logo so the box can sit right under it */
  var wrap = document.createElement("span");
  wrap.className = "star-wrap";
  logo.parentNode.insertBefore(wrap, logo);
  wrap.appendChild(logo);

  var card = document.createElement("div");
  card.className = "star-card";
  card.setAttribute("aria-live", "polite");
  wrap.appendChild(card);

  logo.innerHTML = LOGO_LABEL + ' <span class="arrow">\u25BE</span>';   // permanent label + down arrow
  logo.setAttribute("aria-expanded", "false");
  var arrow = logo.querySelector(".arrow");

  function sign(n) { return (n >= 0 ? "+" : "\u2212") + Math.abs(n).toFixed(2); }

  /* ---------- build the box once, for today's star ---------- */
  (function buildCard() {
    var s = STARS[todaysIndex()];
    // convert RA / Dec / distance into x, y, z (light-years), Earth at (0, 0, 0)
    var ra = s.ra * 15 * Math.PI / 180, dec = s.dec * Math.PI / 180;
    var x = s.dist * Math.cos(dec) * Math.cos(ra);
    var y = s.dist * Math.cos(dec) * Math.sin(ra);
    var z = s.dist * Math.sin(dec);

    card.innerHTML =
      '<div class="name">' + CARD_TITLE_SYMBOL + " " + s.name + "</div>" +
      '<div class="coords"><span><span class="muted">x:</span> ' + sign(x) + '</span><span><span class="muted">y:</span> ' + sign(y) +
        '</span><span><span class="muted">z:</span> ' + sign(z) + ' <span class="muted">ly</span></span></div>' +
      '<div><span class="muted">distance:</span> ' + s.dist.toFixed(2) + " ly (" + (s.dist * KM_PER_LY_TRILLIONS).toFixed(1) + " trillion km)</div>" +
      '<div><span class="muted">type:</span> ' + s.type + "</div>";
  })();

  var hideTimer;
  function show() {
    clearTimeout(hideTimer);
    card.classList.add("open");
    arrow.textContent = "\u25B4";               // up arrow while open
    logo.setAttribute("aria-expanded", "true");
  }
  function hide() {
    card.classList.remove("open");
    arrow.textContent = "\u25BE";               // down arrow while closed
    logo.setAttribute("aria-expanded", "false");
  }

  wrap.addEventListener("mouseenter", show);
  wrap.addEventListener("mouseleave", function () { hideTimer = setTimeout(hide, 150); });
  logo.addEventListener("click", function (e) {
    e.preventDefault();                       // the logo no longer goes home (use the "home" link)
    show();                                   // tapping just shows the box (same star all day)
  });
  document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) hide(); }); // tap elsewhere to close (phones)
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
})();
