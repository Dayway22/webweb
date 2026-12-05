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

  /* ---------- colors (red, green, blue) ---------- */
  var WHITE = [255, 255, 255], BLUE = [120, 170, 255], RED = [255, 110, 110];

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
  function placeScenery() {
    // moon: top right.  galaxy: bottom left.  (change the 0.82 / 0.14 etc. to move them)
    return {
      moonX: Math.round(canvas.width * 0.82 - moonSprite.width / 2),
      moonY: Math.round(canvas.height * 0.14),
      galX: Math.round(canvas.width * 0.16 - GALAXY_SIZE),
      galY: Math.round(canvas.height * 0.78 - GALAXY_SIZE)
    };
  }

  function draw(time) {
    var dt = Math.min((time - lastTime) / 1000 || 0, 0.1);
    lastTime = time; clock += dt;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var p = placeScenery();

    if (SHOW_GALAXY) { ctx.globalAlpha = GALAXY_BRIGHTNESS; ctx.drawImage(galaxySprite, p.galX, p.galY); ctx.globalAlpha = 1; }

    stars.forEach(function (s) {
      s.phase += s.speed * dt;
      var glow = still ? 0.7 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.phase)); // smooth fade between dim and bright
      ctx.fillStyle = rgba(s.color, glow);
      ctx.fillRect(s.x, s.y, PIXEL, PIXEL);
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
