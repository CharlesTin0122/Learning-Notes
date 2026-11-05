/* =============================================================
   transform-order-lab.js — 变换顺序对比（无依赖）
   用法：
     <figure class="sim bleed" data-order-lab
             data-sx="1.6" data-sy="0.7" data-theta="35"
             data-tx="0.8" data-ty="0.6"></figure>

   左面板：S → R → T（先缩放、再旋转、最后平移）= Maya 的默认约定
   右面板：R → S → T（只是把缩放和旋转对调）

   结论：均匀缩放时两者完全相同（均匀缩放与旋转可交换）；
        一旦非均匀缩放，右边的形状立刻被剪切。
   ============================================================= */
(function () {
  "use strict";

  var W = 620;
  var H = 340;
  var PANEL_W = W / 2;
  var SCALE = 52;
  var TITLE_H = 34;

  var COL_A = "#1c6b73";
  var COL_B = "#a15c1f";
  var COL_GRID = "#e9e5dc";
  var COL_AXIS = "#cfc9bd";
  var COL_FAINT = "#b9b3a6";

  /* 不对称的 L 形，这样顺序错误一望即知 */
  var SHAPE = [
    [0.0, 0.0],
    [1.1, 0.0],
    [1.1, 0.4],
    [0.45, 0.4],
    [0.45, 1.0],
    [0.0, 1.0]
  ];
  var MARKER = 1; /* 用 (1.1, 0) 这个尖角当读数点 */

  var PRESETS = [
    { name: "非均匀缩放", sx: 1.6, sy: 0.7, theta: 35, tx: 0.8, ty: 0.6 },
    { name: "均匀缩放", sx: 1.4, sy: 1.4, theta: 35, tx: 0.8, ty: 0.6 },
    { name: "不旋转", sx: 1.6, sy: 0.7, theta: 0, tx: 0.8, ty: 0.6 },
    { name: "归位", sx: 1, sy: 1, theta: 0, tx: 0, ty: 0 }
  ];

  function num(v, fallback) {
    var n = parseFloat(v);
    return isNaN(n) ? fallback : n;
  }

  function trim(n) {
    var s = n.toFixed(2);
    return s.replace(/\.?0+$/, "") || "0";
  }

  function setup(fig) {
    var state = {
      sx: num(fig.getAttribute("data-sx"), 1.6),
      sy: num(fig.getAttribute("data-sy"), 0.7),
      theta: num(fig.getAttribute("data-theta"), 35),
      tx: num(fig.getAttribute("data-tx"), 0.8),
      ty: num(fig.getAttribute("data-ty"), 0.6)
    };

    var body = document.createElement("div");
    body.className = "order-lab-body";

    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      "同一个 L 形在两种变换顺序下的结果对比：非均匀缩放时形状被剪切"
    );
    body.appendChild(canvas);

    var controls = document.createElement("div");
    controls.className = "sim-controls";

    var defs = [
      { key: "sx", label: "缩放 Sₓ", min: 0.3, max: 2.2, step: 0.05 },
      { key: "sy", label: "缩放 S_y", min: 0.3, max: 2.2, step: 0.05 },
      { key: "theta", label: "旋转 θ", min: -180, max: 180, step: 1 },
      { key: "tx", label: "平移 tₓ", min: -2, max: 2, step: 0.05 },
      { key: "ty", label: "平移 t_y", min: -2, max: 2, step: 0.05 }
    ];
    var sliders = {};

    defs.forEach(function (dfn) {
      var wrap = document.createElement("label");
      var span = document.createElement("span");
      span.textContent = dfn.label;

      var input = document.createElement("input");
      input.type = "range";
      input.min = String(dfn.min);
      input.max = String(dfn.max);
      input.step = String(dfn.step);
      input.value = String(state[dfn.key]);

      var val = document.createElement("span");
      val.className = "val";

      function refresh() {
        val.textContent =
          dfn.key === "theta" ? trim(state[dfn.key]) + "°" : trim(state[dfn.key]);
      }
      refresh();

      input.addEventListener("input", function () {
        state[dfn.key] = parseFloat(input.value);
        refresh();
        draw();
      });

      wrap.appendChild(span);
      wrap.appendChild(input);
      wrap.appendChild(val);
      controls.appendChild(wrap);
      sliders[dfn.key] = { input: input, refresh: refresh };
    });

    body.appendChild(controls);

    var presets = document.createElement("div");
    presets.className = "sim-presets";
    PRESETS.forEach(function (ps) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = ps.name;
      b.addEventListener("click", function () {
        Object.keys(ps).forEach(function (k) {
          if (k === "name") return;
          state[k] = ps[k];
        });
        Object.keys(sliders).forEach(function (k) {
          sliders[k].input.value = String(state[k]);
          sliders[k].refresh();
        });
        draw();
      });
      presets.appendChild(b);
    });
    body.appendChild(presets);

    var readout = document.createElement("p");
    readout.className = "sim-readout";
    body.appendChild(readout);

    fig.insertBefore(body, fig.firstChild);

    var ctx = canvas.getContext("2d");

    /* ---------- 两种顺序 ---------- */
    function rot(p) {
      var c = Math.cos((state.theta * Math.PI) / 180);
      var s = Math.sin((state.theta * Math.PI) / 180);
      return [c * p[0] - s * p[1], s * p[0] + c * p[1]];
    }

    function orderA(p) {
      /* 先缩放 → 再旋转 → 最后平移 */
      var q = [state.sx * p[0], state.sy * p[1]];
      q = rot(q);
      return [q[0] + state.tx, q[1] + state.ty];
    }

    function orderB(p) {
      /* 先旋转 → 再缩放 → 最后平移 */
      var q = rot(p);
      q = [state.sx * q[0], state.sy * q[1]];
      return [q[0] + state.tx, q[1] + state.ty];
    }

    /* ---------- 坐标映射 ---------- */
    function makeView(originX, originY) {
      return {
        sx: function (x) { return originX + x * SCALE; },
        sy: function (y) { return originY - y * SCALE; }
      };
    }

    function drawGrid(cx, cy, title) {
      var halfW = PANEL_W / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - halfW, TITLE_H - 2, PANEL_W, H - TITLE_H + 2);
      ctx.clip();

      var view = makeView(cx, cy);
      var R = 2.9;

      ctx.strokeStyle = COL_GRID;
      ctx.lineWidth = 1;
      for (var k = -3; k <= 3; k++) {
        if (k === 0) continue;
        ctx.beginPath();
        ctx.moveTo(view.sx(k), view.sy(-R));
        ctx.lineTo(view.sx(k), view.sy(R));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(view.sx(-R), view.sy(k));
        ctx.lineTo(view.sx(R), view.sy(k));
        ctx.stroke();
      }

      ctx.strokeStyle = COL_AXIS;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(view.sx(-R), view.sy(0));
      ctx.lineTo(view.sx(R), view.sy(0));
      ctx.moveTo(view.sx(0), view.sy(-R));
      ctx.lineTo(view.sx(0), view.sy(R));
      ctx.stroke();
      ctx.restore();

      ctx.font = "600 12px 'Segoe UI', 'Microsoft YaHei', sans-serif";
      ctx.fillStyle = "#4e5460";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(title, cx - halfW + 12, TITLE_H / 2 + 1);

      return view;
    }

    function polygon(view, pts, fill, stroke, dashed) {
      if (!pts.length) return;
      ctx.beginPath();
      ctx.moveTo(view.sx(pts[0][0]), view.sy(pts[0][1]));
      for (var i = 1; i < pts.length; i++) {
        ctx.lineTo(view.sx(pts[i][0]), view.sy(pts[i][1]));
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.save();
        ctx.setLineDash(dashed ? [5, 4] : []);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = dashed ? 1.2 : 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    function marker(view, v, color) {
      ctx.beginPath();
      ctx.arc(view.sx(v[0]), view.sy(v[1]), 4.2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    /* ---------- 主绘制 ---------- */
    function draw() {
      ctx.clearRect(0, 0, W, H);

      var cy = TITLE_H + (H - TITLE_H) / 2;
      var leftX = PANEL_W / 2;
      var rightX = PANEL_W + PANEL_W / 2;

      var viewL = drawGrid(leftX, cy, "S → R → T　先缩放，再旋转，最后平移");
      var viewR = drawGrid(rightX, cy, "R → S → T　先旋转，再缩放，最后平移");

      var aPts = SHAPE.map(orderA);
      var bPts = SHAPE.map(orderB);

      /* 原形状（虚线参考） */
      polygon(viewL, SHAPE, null, COL_FAINT, true);
      polygon(viewR, SHAPE, null, COL_FAINT, true);

      /* 结果 */
      polygon(viewL, aPts, "rgba(28,107,115,0.13)", COL_A, false);
      polygon(viewR, bPts, "rgba(161,92,31,0.13)", COL_B, false);

      marker(viewL, aPts[MARKER], COL_A);
      marker(viewR, bPts[MARKER], COL_B);

      /* 中间分隔 */
      ctx.strokeStyle = "#e2ddd2";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PANEL_W, TITLE_H);
      ctx.lineTo(PANEL_W, H);
      ctx.stroke();

      var a = aPts[MARKER];
      var b = bPts[MARKER];
      var dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      var same = dist < 0.005;

      readout.innerHTML =
        "<span>A 的标记点 <b>(" + trim(a[0]) + ", " + trim(a[1]) + ")</b></span>" +
        "<span>B 的标记点 <b>(" + trim(b[0]) + ", " + trim(b[1]) + ")</b></span>" +
        "<span>" +
        (same
          ? "两点重合 —— <b>这时顺序无关</b>"
          : "两点相距 <b>" + trim(dist) + "</b>") +
        "</span>";
    }

    draw();
  }

  function boot() {
    document.querySelectorAll("[data-order-lab]").forEach(setup);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
