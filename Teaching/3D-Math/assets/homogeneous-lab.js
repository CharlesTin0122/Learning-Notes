/* =============================================================
   homogeneous-lab.js — 齐次坐标：点(w=1) vs 方向(w=0)（无依赖）
   用法：
     <figure class="sim bleed" data-hom-lab
             data-p="-1.2,0.8" data-d="0.87,0.5"
             data-tx="1" data-ty="0.5" data-theta="0"></figure>

   左面板：位置 p（w = 1）—— 平移生效
   右面板：方向 d（w = 0）—— 平移被 w 乘没了

   约定：与 course 一致用列向量 M·v（数学/Unity/OpenGL）。
   Maya 是转置版本，课程里另行说明。
   ============================================================= */
(function () {
  "use strict";

  var W = 620;
  var H = 330;
  var PANEL_W = W / 2;
  var SCALE = 62;

  var COL_POINT = "#1c6b73";   /* accent */
  var COL_DIR = "#a15c1f";     /* amber */
  var COL_GRID = "#e9e5dc";
  var COL_AXIS = "#cfc9bd";
  var COL_FAINT = "#b9b3a6";

  var PRESETS = [
    { name: "仅平移", tx: 1.2, ty: 0.6, theta: 0 },
    { name: "仅旋转", tx: 0, ty: 0, theta: 45 },
    { name: "两者都有", tx: 1.0, ty: 0.4, theta: -35 },
    { name: "归位", tx: 0, ty: 0, theta: 0 }
  ];

  function num(v, fallback) {
    var n = parseFloat(v);
    return isNaN(n) ? fallback : n;
  }

  function pair(attr, fallback) {
    if (!attr) return fallback;
    var parts = attr.split(",");
    if (parts.length < 2) return fallback;
    return [num(parts[0], fallback[0]), num(parts[1], fallback[1])];
  }

  function trim(n) {
    var s = n.toFixed(2);
    return s.replace(/\.?0+$/, "") || "0";
  }

  function setup(fig) {
    var p = pair(fig.getAttribute("data-p"), [-1.2, 0.8]);
    var d = pair(fig.getAttribute("data-d"), [0.87, 0.5]);
    var tx = num(fig.getAttribute("data-tx"), 1.0);
    var ty = num(fig.getAttribute("data-ty"), 0.5);
    var theta = num(fig.getAttribute("data-theta"), 0);

    var body = document.createElement("div");
    body.className = "hom-lab-body";

    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "同一矩阵作用于点与方向的对比：平移只影响点");
    body.appendChild(canvas);

    var controls = document.createElement("div");
    controls.className = "sim-controls";

    var defs = [
      { key: "tx", label: "平移 tₓ", min: -2, max: 2, step: 0.05 },
      { key: "ty", label: "平移 t_y", min: -2, max: 2, step: 0.05 },
      { key: "theta", label: "旋转 θ", min: -180, max: 180, step: 1 }
    ];
    var state = { tx: tx, ty: ty, theta: theta };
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
      val.textContent = dfn.key === "theta" ? trim(state[dfn.key]) + "°" : trim(state[dfn.key]);

      input.addEventListener("input", function () {
        state[dfn.key] = parseFloat(input.value);
        val.textContent = dfn.key === "theta" ? trim(state[dfn.key]) + "°" : trim(state[dfn.key]);
        draw();
      });

      wrap.appendChild(span);
      wrap.appendChild(input);
      wrap.appendChild(val);
      controls.appendChild(wrap);
      sliders[dfn.key] = { input: input, val: val };
    });

    body.appendChild(controls);

    var presets = document.createElement("div");
    presets.className = "sim-presets";
    PRESETS.forEach(function (ps) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = ps.name;
      b.addEventListener("click", function () {
        state.tx = ps.tx;
        state.ty = ps.ty;
        state.theta = ps.theta;
        Object.keys(sliders).forEach(function (k) {
          sliders[k].input.value = String(state[k]);
          sliders[k].val.textContent = k === "theta" ? trim(state[k]) + "°" : trim(state[k]);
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

    /* ---------- 变换 ---------- */
    function applyPoint(v) {
      var c = Math.cos((state.theta * Math.PI) / 180);
      var s = Math.sin((state.theta * Math.PI) / 180);
      return [c * v[0] - s * v[1] + state.tx, s * v[0] + c * v[1] + state.ty];
    }

    function applyDir(v) {
      var c = Math.cos((state.theta * Math.PI) / 180);
      var s = Math.sin((state.theta * Math.PI) / 180);
      return [c * v[0] - s * v[1], s * v[0] + c * v[1]];
    }

    /* ---------- 坐标映射 ---------- */
    function makeView(originX, originY) {
      return {
        sx: function (x) { return originX + x * SCALE; },
        sy: function (y) { return originY - y * SCALE; }
      };
    }

    /* ---------- 基础绘制 ---------- */
    var TITLE_H = 34;

    function panelBackground(cx, cy, title) {
      var halfW = PANEL_W / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - halfW, TITLE_H - 2, PANEL_W, H - TITLE_H + 2);
      ctx.clip();

      var view = makeView(cx, cy);
      var R = 2.3;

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

    function arrow(view, from, to, color, dashed, width) {
      var x0 = view.sx(from[0]);
      var y0 = view.sy(from[1]);
      var x1 = view.sx(to[0]);
      var y1 = view.sy(to[1]);
      var dx = x1 - x0;
      var dy = y1 - y0;
      var len = Math.hypot(dx, dy);
      if (len < 0.8) return;

      var ux = dx / len;
      var uy = dy / len;
      var head = Math.min(11, len * 0.4);

      ctx.save();
      ctx.setLineDash(dashed ? [5, 4] : []);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width || 2;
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
      ctx.fill();
    }

    function dot(view, v, color, hollow) {
      ctx.beginPath();
      ctx.arc(view.sx(v[0]), view.sy(v[1]), hollow ? 5 : 5.5, 0, Math.PI * 2);
      if (hollow) {
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = color;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
    }

    function label(view, v, text, color, dx, dy) {
      ctx.font = "600 13px Georgia, serif";
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, view.sx(v[0]) + (dx || 0), view.sy(v[1]) + (dy || 0));
    }

    /* ---------- 主绘制 ---------- */
    function draw() {
      ctx.clearRect(0, 0, W, H);

      var cy = TITLE_H + (H - TITLE_H) / 2;
      var leftX = PANEL_W / 2;
      var rightX = PANEL_W + PANEL_W / 2;

      /* 左：点（w = 1） */
      var vL = panelBackground(leftX, cy, "位置 p（w = 1）—— 平移生效");
      var p2 = applyPoint(p);
      arrow(vL, [0, 0], p, COL_FAINT, true, 1.5);
      dot(vL, p, COL_FAINT, true);
      label(vL, p, "p", "#8b9099", 12, -12);

      arrow(vL, [0, 0], p2, COL_POINT, false, 2.6);
      dot(vL, p2, COL_POINT, false);
      label(vL, p2, "M·p", COL_POINT, 18, -14);

      /* 右：方向（w = 0） */
      var vR = panelBackground(rightX, cy, "方向 d（w = 0）—— 平移被乘没了");
      var d2 = applyDir(d);
      arrow(vR, [0, 0], d, COL_FAINT, true, 1.5);
      label(vR, d, "d", "#8b9099", 12, -14);

      arrow(vR, [0, 0], d2, COL_DIR, false, 2.6);
      label(vR, d2, "M·d", COL_DIR, 30, -22);

      ctx.strokeStyle = "#e2ddd2";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PANEL_W, TITLE_H);
      ctx.lineTo(PANEL_W, H);
      ctx.stroke();

      readout.innerHTML =
        "<span>M·p = <b>(" + trim(p2[0]) + ", " + trim(p2[1]) + ")</b></span>" +
        "<span>M·d = <b>(" + trim(d2[0]) + ", " + trim(d2[1]) + ")</b></span>" +
        "<span>w=1 时加上位移 <b>(" + trim(state.tx) + ", " + trim(state.ty) + ")</b>；" +
        "w=0 时加 <b>(0, 0)</b></span>";
    }

    draw();
  }

  function boot() {
    document.querySelectorAll("[data-hom-lab]").forEach(setup);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
