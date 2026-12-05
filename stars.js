// ===== stars.js : the lighting-up pixel stars =====
(function () {
  // SETTINGS you can change:
  var STAR_COUNT = 120;      // how many stars
  var PIXEL_SIZE = 3;        // size of each square star (pixels)
  var TWINKLE_SPEED = 0.012; // bigger = faster twinkle
  var STAR_COLOR = "255,255,255"; // red,green,blue (try "127,224,184" for mint)

  var canvas = document.getElementById("stars");
  var ctx = canvas.getContext("2d");
  var stars = [];
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = [];
    for (var i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: Math.floor(Math.random() * canvas.width / PIXEL_SIZE) * PIXEL_SIZE, // snap to pixel grid
        y: Math.floor(Math.random() * canvas.height / PIXEL_SIZE) * PIXEL_SIZE,
        phase: Math.random() * Math.PI * 2,            // each star twinkles at a different moment
        speed: TWINKLE_SPEED * (0.5 + Math.random())
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(function (s) {
      s.phase += s.speed;
      var glow = Math.max(0, Math.sin(s.phase)); // 0 = dark, 1 = fully lit
      ctx.fillStyle = "rgba(" + STAR_COLOR + "," + (still ? 0.6 : glow) + ")";
      ctx.fillRect(s.x, s.y, PIXEL_SIZE, PIXEL_SIZE);
    });
    if (!still) requestAnimationFrame(draw);
  }

  window.addEventListener("resize", function () { resize(); if (still) draw(); });
  resize();
  draw();
})();
