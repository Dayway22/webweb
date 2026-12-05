// VERSION 5 (hover box, one star per day, scrolling sky). If your repo copy of stars.js does not start with this line, it is an OLD file.
// ===== stars.js : pixel night sky (stars, moon, galaxy, meteor showers) =====
(function () {

  /* ---------- SETTINGS: change these numbers to adjust the sky ---------- */
  var STAR_COUNT       = 130;   // how many stars
  var PIXEL            = 3;     // size of one star pixel
  var TWINKLE_SLOW     = 1;     // bigger = slower twinkle (try 0.5 for faster, 2 for slower)
  var BLUE_CHANCE      = 0.12;  // share of stars that are blue
  var RED_CHANCE       = 0.07;  // share of stars that are red

  var SHOW_MOON        = true;
  var MOON_PIXEL       = 5;     // size of one moon pixel (bigger = bigger moon)

  var SHOW_GALAXY      = true;
  var GALAXY_SIZE      = 150;   // radius of the galaxy in pixels
  var GALAXY_BRIGHTNESS = 0.7;  // 0 = invisible, 1 = full

  var SHOW_METEORS     = true;
  var FIRST_SHOWER_IN  = 6;     // seconds until the first shower
  var SHOWER_EVERY     = [25, 45]; // wait between showers (min, max seconds)
  var METEORS_PER_SHOWER = [4, 7]; // how many meteors in one shower

  /* SCROLLING SKY: the background moves a little as you scroll, like looking out of a moving window */
  var HIDE_SCROLLBAR   = true;  // true = remove the scroll bar on the right (scrolling still works) on every page
  var PARALLAX         = true;  // true = sky moves when you scroll, false = sky stays still
  var STAR_PARALLAX    = [0.1, 0.5]; // how far stars move per scroll (small = far away, slow; big = close, faster)
  var MOON_PARALLAX    = 0.3;   // moon speed (1 = same speed as the page text)
  var GALAXY_PARALLAX  = 0.2;   // galaxy speed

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
  var stars = [], meteors = [], moonSprite, galaxySprite, nextShower, lastTime = 0, clock = 0;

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

  /* ---------- moon: pixel art drawn once onto a small hidden canvas ---------- */
  function makeMoon() {
    var R = 7, size = R * 2 + 1;
    var c = document.createElement("canvas");
    c.width = c.height = size * MOON_PIXEL;
    var g = c.getContext("2d");
    var craters = [[-3, -2, 1], [2, -3, 1], [1, 2, 2], [-2, 3, 1], [4, 0, 1]]; // x, y, radius
    for (var y = -R; y <= R; y++) {
      for (var x = -R; x <= R; x++) {
        if (x * x + y * y > R * R + 1) continue;           // outside the circle
        var color = [236, 233, 215];                        // light moon
        var shadow = (x - 4) * (x - 4) + (y + 1) * (y + 1) > 80; // dark side (bottom-left)
        if (shadow) color = [92, 94, 112];
        craters.forEach(function (k) {
          if ((x - k[0]) * (x - k[0]) + (y - k[1]) * (y - k[1]) <= k[2] * k[2]) {
            color = shadow ? [72, 74, 92] : [196, 193, 178];
          }
        });
        g.fillStyle = "rgb(" + color.join(",") + ")";
        g.fillRect((x + R) * MOON_PIXEL, (y + R) * MOON_PIXEL, MOON_PIXEL, MOON_PIXEL);
      }
    }
    moonSprite = c;
  }

  /* ---------- galaxy: spiral of pixels drawn once onto a hidden canvas ---------- */
  function makeGalaxy() {
    var s = GALAXY_SIZE * 2;
    var c = document.createElement("canvas");
    c.width = c.height = s;
    var g = c.getContext("2d");
    var arms = 2, points = 1100;
    for (var i = 0; i < points; i++) {
      var dist = Math.pow(Math.random(), 1.3) * GALAXY_SIZE;                 // more dots near the middle
      var angle = (i % arms) * Math.PI + dist / GALAXY_SIZE * 4.2 + rand(-0.3, 0.3) * (0.3 + dist / GALAXY_SIZE);
      var x = Math.cos(angle) * dist, y = Math.sin(angle) * dist * 0.45;     // squash into a tilted disc
      var tilt = -0.5, rx = x * Math.cos(tilt) - y * Math.sin(tilt), ry = x * Math.sin(tilt) + y * Math.cos(tilt);
      var t = dist / GALAXY_SIZE;
      var col = t < 0.2 ? [255, 236, 200] : t < 0.55 ? [190, 160, 255] : [110, 150, 255]; // warm core, blue-purple edges
      g.fillStyle = rgba(col, (1 - t * 0.7) * 0.9);
      g.fillRect(snap(rx + GALAXY_SIZE), snap(ry + GALAXY_SIZE), PIXEL, PIXEL);
    }
    galaxySprite = c;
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
    // moon: top right.  galaxy: bottom left.  (change the 0.82 / 0.14 etc. to move them)
    return {
      moonX: Math.round(canvas.width * 0.82 - moonSprite.width / 2),
      moonY: Math.round(canvas.height * 0.14 - scroll * MOON_PARALLAX),
      galX: Math.round(canvas.width * 0.16 - GALAXY_SIZE),
      galY: Math.round(canvas.height * 0.78 - GALAXY_SIZE - scroll * GALAXY_PARALLAX)
    };
  }

  function draw(time) {
    var dt = Math.min((time - lastTime) / 1000 || 0, 0.1);
    lastTime = time; clock += dt;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var scroll = (still || !PARALLAX) ? 0 : window.scrollY;   // how far the page is scrolled
    var p = placeScenery(scroll);

    if (SHOW_GALAXY) { ctx.globalAlpha = GALAXY_BRIGHTNESS; ctx.drawImage(galaxySprite, p.galX, p.galY); ctx.globalAlpha = 1; }

    stars.forEach(function (s) {
      s.phase += s.speed * dt;
      var glow = still ? 0.7 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.phase)); // smooth fade between dim and bright
      // stars wrap around the screen, so the sky never runs out however long the page is
      var sy = snap(((s.y - scroll * s.depth) % canvas.height + canvas.height) % canvas.height);
      ctx.fillStyle = rgba(s.color, Math.min(1, glow * (0.5 + s.depth)));   // far stars are dimmer
      ctx.fillRect(s.x, sy, PIXEL, PIXEL);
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
    if (still) draw(0);
  }

  makeMoon();
  makeGalaxy();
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
  var BOX_WIDTH_MULTIPLIER = 1.7;              // CHANGE: box width = this x the logo width (smaller number = smaller box)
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
    ".star-card{position:absolute;top:100%;left:0;z-index:5;margin-top:6px;padding:7px 10px;max-width:calc(100vw - 48px);" +
      "border:1px solid var(--line);background:rgba(0,0,0," + BOX_OPACITY + ");font-size:" + BOX_TEXT_SIZE + ";line-height:1.4;display:none}" +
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
    card.style.width = Math.round(logo.offsetWidth * BOX_WIDTH_MULTIPLIER) + "px";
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
