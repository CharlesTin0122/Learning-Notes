/* =============================================================
   matrix-lab.js — 可拖动的 2×2 线性变换可视化（无依赖）
   用法：
     <figure class="sim" data-matrix-lab
             data-matrix="[[1,0],[0,1]]" data-range="2.5"></figure>

   约定（与课程一致，也与 Unity/UE 一致）：
     M = [[a, b],
          [c, d]]     列 = 基向量的像
     î → (a, c)        ĵ → (b, d)
     但是 Maya 用行向量约定（v' = v·M），是这里的转置 —— 课程里有讲。
   ============================================================= */
(function () {
  "use strict";

  var HALF_PX = 280;          // canvas 逻辑半宽
  var UNITS_ACROSS = 5;       // 横向可见 ±2.5 个单位

  var PRESETS = [
    { name: "单位矩阵", m: [[1, 0], [0, 1]] },
    {
      name: "旋转 30°",
      m: [
        [0.87, -0.5],
        [0.5, 0.87]
      ]
    },
    { name: "剪切", m: [[1, 1], [0, 1]] },
    { name: "缩放", m: [[2, 0], [0, 0.5]] },
    { name: "退化 (det=0)", m: [[1, 1], [1, 1]] }
  ];

  function trim(n) {
    var s = n.toFixed(2);
    return s.replace(/\.?0+$/, "") || "0";
  }

  function setup(fig) {
    var size = HALF_PX * 2;
    var range = parseFloat(fig.getAttribute("data-range")) || 2.5;
    var scale = size / (UNITS_ACROSS * (range / 2.5));

    var m = [
      [1, 0],
      [0, 1]
    ];
    try {
      var raw = fig.getAttribute("data-matrix");
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.length === 2) m = parsed;
      }
    } catch (e) {
      /* 保持默认 */
    }

    // ---------- 构建 DOM ----------
    var body = document.createElement("div");
    body.className = "matrix-lab-body";

    var canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "线性变换可视化：可拖动两个基向量箭头");
    body.appendChild(canvas);

    var controls = document.createElement("div");
    controls.className = "sim-controls";

    var specs = [
      { key: "a", label: "î → x", idx: [0, 0] },
      { key: "c", label: "î → y", idx: [1, 0] },
      { key: "b", label: "ĵ → x", idx: [0, 1] },
      { key: "d", label: "ĵ → y", idx: [1, 1] }
    ];
    var sliders = {};

    specs.forEach(function (spec) {
      var wrap = document.createElement("label");
      var span = document.createElement("span");
      span.textContent = spec.label;
      var input = document.createElement("input");
      input.type = "range";
      input.min = "-2";
      input.max = "2";
      input.step = "0.05";
      input.value = String(m[spec.idx[0]][spec.idx[1]]);
      var val = document.createElement("span");
      val.className = "val";
      val.textContent = trim(m[spec.idx[0]][spec.idx[1]]);

      input.addEventListener("input", function () {
        m[spec.idx[0]][spec.idx[1]] = parseFloat(input.value);
        val.textContent = trim(m[spec.idx[0]][spec.idx[1]]);
        draw();
      });

      wrap.appendChild(span);
      wrap.appendChild(input);
      wrap.appendChild(val);
      controls.appendChild(wrap);
      sliders[spec.key] = { input: input, val: val, idx: spec.idx };
    });

    body.appendChild(controls);

    var presets = document.createElement("div");
    presets.className = "sim-presets";
    PRESETS.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = p.name;
      b.addEventListener("click", function () {
        m[0][0] = p.m[0][0];
        m[0][1] = p.m[0][1];
        m[1][0] = p.m[1][0];
        m[1][1] = p.m[1][1];
        syncSliders();
        draw();
      });
      presets.appendChild(b);
    });
    body.appendChild(presets);

    var readout = document.createElement("p");
    readout.className = "sim-readout";
    body.appendChild(readout);

    fig.insertBefore(body, fig.firstChild);

    function syncSliders() {
      Object.keys(sliders).forEach(function (k) {
        var s = sliders[k];
        var v = m[s.idx[0]][s.idx[1]];
        s.input.value = String(v);
        s.val.textContent = trim(v);
      });
    }

    // ---------- 坐标变换 ----------
    var ctx = canvas.getContext("2d");
    var cx = HALF_PX;
    var cy = HALF_PX;

    function sx(x) {
      return cx + x * scale;
    }
    function sy(y) {
      return cy - y * scale;
    }
    function toWorld(px, py) {
      return { x: (px - cx) / scale, y: (cy - py) / scale };
    }

    function apply(v) {
      return {
        x: m[0][0] * v.x + m[0][1] * v.y,
        y: m[1][0] * v.x + m[1][1] * v.y
      };
    }

    // ---------- 绘图 ----------
    function drawGrid() {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      ctx.clip();

      // 原始网格（浅灰）
      ctx.strokeStyle = "#e9e5dc";
      ctx.lineWidth = 1;
      for (var k = -8; k <= 8; k++) {
        if (k === 0) continue;
        ctx.beginPath();
        ctx.moveTo(sx(k), 0);
        ctx.lineTo(sx(k), size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, sy(k));
        ctx.lineTo(size, sy(k));
        ctx.stroke();
      }

      // 坐标轴
      ctx.strokeStyle = "#cfc9bd";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(size, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, size);
      ctx.stroke();

      // 变换后的网格（强调色，细）
      ctx.strokeStyle = "rgba(28,107,115,0.30)";
      ctx.lineWidth = 1;
      var T = 6;
      for (var j = -8; j <= 8; j++) {
        // 世界竖线 x=j  →  M*(j, t)
        var p1 = apply({ x: j, y: -T });
        var p2 = apply({ x: j, y: T });
        ctx.beginPath();
        ctx.moveTo(sx(p1.x), sy(p1.y));
        ctx.lineTo(sx(p2.x), sy(p2.y));
        ctx.stroke();

        // 世界横线 y=j  →  M*(t, j)
        var q1 = apply({ x: -T, y: j });
        var q2 = apply({ x: T, y: j });
        ctx.beginPath();
        ctx.moveTo(sx(q1.x), sy(q1.y));
        ctx.lineTo(sx(q2.x), sy(q2.y));
        ctx.stroke();
      }

      ctx.restore();
    }

    function drawUnitSquare() {
      // 原始单位方块（虚线参考）
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "#b9b3a6";
      ctx.lineWidth = 1;
      ctx.strokeRect(sx(0), sy(1), scale, scale);
      ctx.restore();

      // 变换后的单位方块（平行四边形）
      var o = { x: 0, y: 0 };
      var iTip = apply({ x: 1, y: 0 });
      var jTip = apply({ x: 0, y: 1 });
      var corner = { x: iTip.x + jTip.x, y: iTip.y + jTip.y };

      ctx.beginPath();
      ctx.moveTo(sx(o.x), sy(o.y));
      ctx.lineTo(sx(iTip.x), sy(iTip.y));
      ctx.lineTo(sx(corner.x), sy(corner.y));
      ctx.lineTo(sx(jTip.x), sy(jTip.y));
      ctx.closePath();
      ctx.fillStyle = "rgba(28,107,115,0.13)";
      ctx.fill();
      ctx.strokeStyle = "#1c6b73";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    function arrow(tipX, tipY, color, label, width) {
      var x0 = sx(0);
      var y0 = sy(0);
      var x1 = sx(tipX);
      var y1 = sy(tipY);
      var dx = x1 - x0;
      var dy = y1 - y0;
      var len = Math.hypot(dx, dy);
      if (len < 0.5) return;

      var ux = dx / len;
      var uy = dy / len;
      var head = Math.min(13, len * 0.42);

      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1 - ux * head * 0.6, y1 - uy * head * 0.6);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - ux * head - uy * head * 0.42, y1 - uy * head + ux * head * 0.42);
      ctx.lineTo(x1 - ux * head + uy * head * 0.42, y1 - uy * head - ux * head * 0.42);
      ctx.closePath();
      ctx.fill();

      if (label) {
        ctx.font = "600 15px Georgia, serif";
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        var lx = x1 + ux * 17;
        var ly = y1 + uy * 17;
        ctx.fillText(label, lx, ly);
      }
    }

    function draw() {
      ctx.clearRect(0, 0, size, size);
      drawGrid();
      drawUnitSquare();
      arrow(m[0][0], m[1][0], "#1c6b73", "î", 2.6);
      arrow(m[0][1], m[1][1], "#a15c1f", "ĵ", 2.6);

      var det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
      var area = Math.abs(det);
      var orient = det >= 0 ? "保持" : "翻转";
      readout.innerHTML =
        '<span>M = [ [' +
        trim(m[0][0]) + ", " + trim(m[0][1]) + "], ["
        + trim(m[1][0]) + ", " + trim(m[1][1]) + "] ]</span>" +
        "<span>det = <b>" + det.toFixed(2) + "</b></span>" +
        "<span>面积 ×<b>" + area.toFixed(2) + "</b></span>" +
        "<span>朝向: <b>" + orient + "</b></span>";
    }

    // ---------- 拖拽基向量 ----------
    var drag = null;

    function nearestTip(px, py) {
      var tips = [
        { idx: 0, x: sx(m[0][0]), y: sy(m[1][0]) },
        { idx: 1, x: sx(m[0][1]), y: sy(m[1][1]) }
      ];
      var best = null;
      tips.forEach(function (t) {
        var d = Math.hypot(t.x - px, t.y - py);
        if (d < 26 && (!best || d < best.d)) best = { d: d, idx: t.idx };
      });
      return best ? best.idx : null;
    }

    function localPoint(ev) {
      var r = canvas.getBoundingClientRect();
      var px = ev.clientX - r.left;
      var py = ev.clientY - r.top;
      // canvas 内部分辨率与 CSS 尺寸的比例
      return {
        x: px * (size / r.width),
        y: py * (size / r.height)
      };
    }

    function setColumn(idx, wx, wy) {
      var snap = function (v) {
        return Math.round(v / 0.05) * 0.05;
      };
      var x = Math.max(-2, Math.min(2, snap(wx)));
      var y = Math.max(-2, Math.min(2, snap(wy)));
      m[0][idx] = x;
      m[1][idx] = y;
      syncSliders();
      draw();
    }

    canvas.addEventListener("pointerdown", function (ev) {
      var p = localPoint(ev);
      var idx = nearestTip(p.x, p.y);
      if (idx === null) return;
      drag = idx;
      canvas.setPointerCapture(ev.pointerId);
      canvas.style.cursor = "grabbing";
      ev.preventDefault();
    });

    canvas.addEventListener("pointermove", function (ev) {
      var p = localPoint(ev);
      if (drag === null) {
        canvas.style.cursor = nearestTip(p.x, p.y) === null ? "default" : "grab";
        return;
      }
      var w = toWorld(p.x, p.y);
      setColumn(drag, w.x, w.y);
    });

    function endDrag(ev) {
      if (drag === null) return;
      drag = null;
      canvas.style.cursor = "default";
      if (ev && ev.pointerId !== undefined && canvas.releasePointerCapture) {
        try {
          canvas.releasePointerCapture(ev.pointerId);
        } catch (e) {
          /* ignore */
        }
      }
    }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", function () {
      if (drag === null) canvas.style.cursor = "default";
    });

    // 键盘微调：聚焦画布后可用方向键移动 î
    canvas.tabIndex = 0;
    canvas.addEventListener("keydown", function (ev) {
      var step = ev.shiftKey ? 0.05 : 0.25;
      var moved = false;
      if (ev.key === "ArrowLeft") { m[0][0] -= step; moved = true; }
      if (ev.key === "ArrowRight") { m[0][0] += step; moved = true; }
      if (ev.key === "ArrowUp") { m[1][0] += step; moved = true; }
      if (ev.key === "ArrowDown") { m[1][0] -= step; moved = true; }
      if (moved) {
        m[0][0] = Math.max(-2, Math.min(2, m[0][0]));
        m[1][0] = Math.max(-2, Math.min(2, m[1][0]));
        syncSliders();
        draw();
        ev.preventDefault();
      }
    });

    draw();
  }

  function boot() {
    document.querySelectorAll("[data-matrix-lab]").forEach(setup);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
