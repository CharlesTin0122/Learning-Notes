/* =============================================================
   decompose-lab.js — 2×2 矩阵分解可视化（Gram-Schmidt 分步）（无依赖）
   用法：
     <figure class="sim bleed" data-decompose-lab
             data-m="1.15,0.27,2.0,0.95"></figure>

   拖动两支基向量（列向量约定：第一列 = î 的像）
   实时读出：scale_x / scale_y / 旋转角 / shear，并把 Gram-Schmidt
   的三步画出来：
     step1 取 î 方向 → |î| 就是 scale_x
     step2 把 ĵ 沿 î 方向的投影减掉 → 剩下的长度就是 scale_y
     step3 减掉的那段 / scale_y = shear
   ============================================================= */
(function () {
  "use strict";

  var W = 560;
  var H = 400;
  var SCALE = 62;
  var COL_I = "#1c6b73";
  var COL_J = "#a15c1f";
  var COL_GRID = "#e9e5dc";
  var COL_AXIS = "#cfc9bd";
  var COL_ORTHO = "#2f7a4f";
  var COL_SHEAR = "#a83232";

  var PRESETS = [
    { name: "纯旋转", m: [0.87, 0.5, -0.5, 0.87] },
    { name: "纯缩放", m: [1.6, 0, 0, 0.7] },
    { name: "纯剪切", m: [1, 0, 0.8, 1] },
    { name: "缩放+剪切", m: [1.3, 0, 0.7, 0.8] },
    { name: "单位", m: [1, 0, 0, 1] }
  ];

  function trim(n, d) {
    var s = n.toFixed(d === undefined ? 2 : d);
    return s.replace(/\.?0+$/, "") || "0";
  }

  function setup(fig) {
    var m = [1, 0, 0, 1];
    var raw = fig.getAttribute("data-m");
    if (raw) {
      var parts = raw.split(",").map(parseFloat);
      if (parts.length === 4 && parts.every(function (x) { return !isNaN(x); })) m = parts;
    }

    var body = document.createElement("div");
    body.className = "decompose-lab-body";

    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "二维矩阵分解：拖动两个基向量观察 scale、旋转与 shear");
    body.appendChild(canvas);

    var presets = document.createElement("div");
    presets.className = "sim-presets";
    PRESETS.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = p.name;
      b.addEventListener("click", function () {
        m[0] = p.m[0]; m[1] = p.m[1]; m[2] = p.m[2]; m[3] = p.m[3];
        draw();
      });
      presets.appendChild(b);
    });
    body.appendChild(presets);

    var readout = document.createElement("p");
    readout.className = "sim-readout";
    body.appendChild(readout);

    var steps = document.createElement("div");
    steps.className = "decompose-steps";
    body.appendChild(steps);

    fig.insertBefore(body, fig.firstChild);

    var ctx = canvas.getContext("2d");
    var ox = W / 2;
    var oy = H / 2;

    function sx(x) { return ox + x * SCALE; }
    function sy(y) { return oy - y * SCALE; }
    function toWorld(px, py) { return [(px - ox) / SCALE, (oy - py) / SCALE]; }

    /* 列向量约定：col0 = 第 0 列 = î 的像 */
    function col0() { return [m[0], m[1]]; }
    function col1() { return [m[2], m[3]]; }

    function dot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
    function len(a) { return Math.sqrt(dot(a, a)); }

    function decomposition() {
      var c0 = col0();
      var c1 = col1();

      var s0 = len(c0);
      var u0 = s0 < 1e-9 ? [1, 0] : [c0[0] / s0, c0[1] / s0];

      var proj = dot(c1, u0);                     /* c1 在 u0 上的投影长度 */
      var v1 = [c1[0] - proj * u0[0], c1[1] - proj * u0[1]];
      var s1 = len(v1);
      var u1 = s1 < 1e-9 ? [-u0[1], u0[0]] : [v1[0] / s1, v1[1] / s1];

      /* Maya 约定：shear = 投影 ÷ 该向量自己的 scale */
      var shear = s1 < 1e-9 ? 0 : proj / s1;

      /* 旋转角：u0 相对 X 轴的角度；行列式符号决定手性 */
      var ang = Math.atan2(u0[1], u0[0]) * 180 / Math.PI;
      var det = m[0] * m[3] - m[1] * m[2];

      return {
        c0: c0, c1: c1, s0: s0, s1: s1,
        u0: u0, u1: u1, proj: proj, shear: shear,
        ang: ang, det: det, v1: v1
      };
    }

    function arrow(from, to, color, width, dashed) {
      var x0 = sx(from[0]), y0 = sy(from[1]);
      var x1 = sx(to[0]), y1 = sy(to[1]);
      var dx = x1 - x0, dy = y1 - y0;
      var L = Math.hypot(dx, dy);
      if (L < 0.8) return;
      var ux = dx / L, uy = dy / L;
      var head = Math.min(12, L * 0.4);

      ctx.save();
      ctx.setLineDash(dashed ? [5, 4] : []);
      ctx.strokeStyle = color;
      ctx.lineWidth = width || 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1 - ux * head * 0.55, y1 - uy * head * 0.55);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - ux * head - uy * head * 0.4, y1 - uy * head + ux * head * 0.4);
      ctx.lineTo(x1 - ux * head + uy * head * 0.4, y1 - uy * head - ux * head * 0.4);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      /* 网格 */
      ctx.strokeStyle = COL_GRID;
      ctx.lineWidth = 1;
      for (var k = -3; k <= 3; k++) {
        if (k === 0) continue;
        ctx.beginPath(); ctx.moveTo(sx(k), 0); ctx.lineTo(sx(k), H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, sy(k)); ctx.lineTo(W, sy(k)); ctx.stroke();
      }
      ctx.strokeStyle = COL_AXIS;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox, 0); ctx.lineTo(ox, H); ctx.stroke();

      var d = decomposition();

      /* 原单位方块（虚线） */
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#c2bcae";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx(0), sy(1), SCALE, SCALE);
      ctx.restore();

      /* 变换后平行四边形 */
      var corner = [d.c0[0] + d.c1[0], d.c0[1] + d.c1[1]];
      ctx.beginPath();
      ctx.moveTo(sx(0), sy(0));
      ctx.lineTo(sx(d.c0[0]), sy(d.c0[1]));
      ctx.lineTo(sx(corner[0]), sy(corner[1]));
      ctx.lineTo(sx(d.c1[0]), sy(d.c1[1]));
      ctx.closePath();
      ctx.fillStyle = "rgba(28,107,115,0.10)";
      ctx.fill();
      ctx.strokeStyle = "#1c6b73";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      /* 剪切分量：从垂足到 c1 的那一段 */
      if (d.s1 > 1e-6 && Math.abs(d.proj) > 1e-4) {
        var foot = [d.proj * d.u0[0], d.proj * d.u0[1]];
        arrow(foot, d.c1, COL_SHEAR, 3.2, false);
        ctx.font = "600 12px 'Segoe UI', sans-serif";
        ctx.fillStyle = COL_SHEAR;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("剪切分量", sx(d.c1[0]) + 10, sy(d.c1[1]) + 14);
      }

      /* 正交化后的方向 */
      arrow([0, 0], [d.proj * d.u0[0], d.proj * d.u0[1]], COL_ORTHO, 1.6, true);

      /* 两支原基向量 */
      arrow([0, 0], d.c0, COL_I, 2.8, false);
      arrow([0, 0], d.c1, COL_J, 2.8, false);

      ctx.font = "600 14px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COL_I;
      ctx.fillText("î", sx(d.c0[0]) + 14, sy(d.c0[1]) - 12);
      ctx.fillStyle = COL_J;
      ctx.fillText("ĵ", sx(d.c1[0]) + 14, sy(d.c1[1]) - 12);

      /* 读数 */
      readout.innerHTML =
        "<span>scale_x = <b>" + trim(d.s0, 3) + "</b></span>" +
        "<span>scale_y = <b>" + trim(d.s1, 3) + "</b></span>" +
        "<span>旋转 = <b>" + trim(d.ang, 1) + "°</b></span>" +
        "<span>shear = <b>" + trim(d.shear, 3) + "</b></span>" +
        "<span>det = <b>" + trim(d.det, 2) + "</b>" + (d.det < 0 ? "（翻面）" : "") + "</span>";

      /* 分步说明 */
      steps.innerHTML =
        "<div class=\"dstep\"><b>①</b> scale_x = |î| = <code>" + trim(d.s0, 3) + "</code></div>" +
        "<div class=\"dstep\"><b>②</b> ĵ 在 î 方向上的投影 = <code>" + trim(d.proj, 3) + "</code>" +
        "，减掉它剩下的长度 scale_y = <code>" + trim(d.s1, 3) + "</code></div>" +
        "<div class=\"dstep\"><b>③</b> shear = 投影 ÷ scale_y = <code>" +
        trim(d.proj, 3) + " ÷ " + trim(d.s1, 3) + " = " +
        trim(d.shear, 3) + "</code>" +
        (Math.abs(d.shear) < 1e-4 ? "　（正交，无剪切）" : "") + "</div>";
    }

    /* ---------- 拖拽 ---------- */
    var drag = null;

    function nearest(px, py) {
      var c0 = col0(), c1 = col1();
      var cand = [
        { i: 0, x: sx(c0[0]), y: sy(c0[1]) },
        { i: 1, x: sx(c1[0]), y: sy(c1[1]) }
      ];
      var best = null;
      cand.forEach(function (c) {
        var dd = Math.hypot(c.x - px, c.y - py);
        if (dd < 28 && (!best || dd < best.d)) best = { d: dd, i: c.i };
      });
      return best ? best.i : null;
    }

    function local(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left) * (W / r.width),
        y: (ev.clientY - r.top) * (H / r.height)
      };
    }

    canvas.addEventListener("pointerdown", function (ev) {
      var p = local(ev);
      var i = nearest(p.x, p.y);
      if (i === null) return;
      drag = i;
      canvas.setPointerCapture(ev.pointerId);
      canvas.style.cursor = "grabbing";
      ev.preventDefault();
    });

    canvas.addEventListener("pointermove", function (ev) {
      var p = local(ev);
      if (drag === null) {
        canvas.style.cursor = nearest(p.x, p.y) === null ? "default" : "grab";
        return;
      }
      var w = toWorld(p.x, p.y);
      var snap = function (v) { return Math.round(v / 0.05) * 0.05; };
      var x = Math.max(-2.4, Math.min(2.4, snap(w[0])));
      var y = Math.max(-2.4, Math.min(2.4, snap(w[1])));
      if (drag === 0) { m[0] = x; m[1] = y; }
      else { m[2] = x; m[3] = y; }
      draw();
    });

    function end(ev) {
      if (drag === null) return;
      drag = null;
      canvas.style.cursor = "default";
      if (ev && ev.pointerId !== undefined && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      }
    }
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);

    draw();
  }

  function boot() {
    document.querySelectorAll("[data-decompose-lab]").forEach(setup);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
