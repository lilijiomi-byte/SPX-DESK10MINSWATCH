/* SPX 日内报告交互 K 线 (2026-12-30): 1m/5m 切换, 拖动平移, 双指/滚轮缩放, 点按看 OHLC.
   数据内嵌在 .spx-ichart 内的 application/json: bars=[[分钟数,o,h,l,c]...] (1m),
   lines=[{v,label,color,dash}], band={hi,lo,label}. 无外部依赖. */
(function () {
  if (window.__spxIChart) { window.__spxIChart.init(); return; }
  var CSS = ".spx-ichart{background:#0d1117;border:1px solid #2a313b;padding:8px;margin:0 0 14px}" +
    ".ich-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}" +
    ".ich-bar button{background:#1c2430;color:#c9d4e3;border:1px solid #39465a;border-radius:6px;" +
    "padding:5px 14px;font:700 13px ui-monospace,monospace;cursor:pointer}" +
    ".ich-bar button.on{background:#f59e0b;color:#111;border-color:#f59e0b}" +
    ".ich-info{color:#e6edf3;font:600 12px ui-monospace,monospace;margin-left:4px}" +
    ".spx-ichart canvas{display:block;width:100%;height:340px;touch-action:none;cursor:grab}" +
    "@media(max-width:760px){.spx-ichart canvas{height:300px}}" +
    ".ich-legend{color:#9fb0c3;font:12px/1.7 ui-monospace,monospace;margin-top:4px}" +
    ".ich-legend b{font-weight:700}";
  var st = document.createElement("style"); st.textContent = CSS;
  document.head.appendChild(st);

  function agg(bars, tf) {
    if (tf === 1) return bars;
    var out = [], cur = null;
    bars.forEach(function (b) {
      var k = Math.floor(b[0] / tf) * tf;
      if (!cur || cur[0] !== k) { cur = [k, b[1], b[2], b[3], b[4]]; out.push(cur); }
      else { cur[2] = Math.max(cur[2], b[2]); cur[3] = Math.min(cur[3], b[3]); cur[4] = b[4]; }
    });
    return out;
  }
  function hhmm(m) {
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }

  function setup(root) {
    if (root.__ich) return; root.__ich = true;
    var data = JSON.parse(root.querySelector("script[type='application/json']").textContent);
    var cv = root.querySelector("canvas"), info = root.querySelector(".ich-info");
    var btns = root.querySelectorAll(".ich-bar button");
    var tf = 5, bars = agg(data.bars, tf);
    var view = { start: 0, count: bars.length }; // 可见 bar 窗口
    var sel = -1;

    function clamp() {
      view.count = Math.max(10, Math.min(bars.length, view.count));
      view.start = Math.max(0, Math.min(bars.length - view.count, view.start));
    }
    function draw() {
      clamp();
      var dpr = window.devicePixelRatio || 1;
      var W = cv.clientWidth, H = cv.clientHeight;
      if (!W) return; // 隐藏面板 (all.html 未选中 tab) 时跳过, 显示后由 resize/点击重绘
      if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      var g = cv.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = "#0d1117"; g.fillRect(0, 0, W, H);
      var padR = 52, padB = 18, padT = 6;
      var pw = W - padR, ph = H - padB - padT;
      var vis = bars.slice(view.start, view.start + view.count);
      var lo = 1e18, hi = -1e18;
      vis.forEach(function (b) { lo = Math.min(lo, b[3]); hi = Math.max(hi, b[2]); });
      (data.lines || []).forEach(function (L) {
        if (L.v > lo - (hi - lo) * 0.35 && L.v < hi + (hi - lo) * 0.35) {
          lo = Math.min(lo, L.v); hi = Math.max(hi, L.v);
        }
      });
      var pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
      var Y = function (v) { return padT + (hi - v) / (hi - lo) * ph; };
      var step = pw / view.count, bw = Math.max(1, step * 0.7);
      // 盘前灰带
      if (data.band && data.band.hi && data.band.lo) {
        g.fillStyle = "rgba(148,163,184,.16)";
        var y1 = Y(Math.min(data.band.hi, hi)), y2 = Y(Math.max(data.band.lo, lo));
        if (y2 > y1) g.fillRect(0, y1, pw, y2 - y1);
      }
      // 网格 + Y 轴
      g.font = "10px ui-monospace,monospace"; g.textBaseline = "middle";
      for (var i = 0; i <= 4; i++) {
        var v = lo + (hi - lo) * i / 4, y = Y(v);
        g.strokeStyle = "rgba(120,140,165,.18)"; g.beginPath();
        g.moveTo(0, y); g.lineTo(pw, y); g.stroke();
        g.fillStyle = "#8b9bb4"; g.fillText(v.toFixed(0), pw + 4, y);
      }
      // 关键线
      (data.lines || []).forEach(function (L) {
        if (L.v < lo || L.v > hi) return;
        g.strokeStyle = L.color; g.lineWidth = 1;
        g.setLineDash(L.dash ? [5, 4] : []);
        g.beginPath(); g.moveTo(0, Y(L.v)); g.lineTo(pw, Y(L.v)); g.stroke();
        g.setLineDash([]);
        g.fillStyle = L.color;
        g.fillText(L.label + " " + L.v.toFixed(L.v % 1 ? 1 : 0), 4, Y(L.v) - 7);
      });
      // K 线
      vis.forEach(function (b, i) {
        var x = i * step + step / 2, up = b[4] >= b[1];
        g.strokeStyle = g.fillStyle = up ? "#22c55e" : "#ef4444";
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, Y(b[2])); g.lineTo(x, Y(b[3])); g.stroke();
        var yO = Y(b[1]), yC = Y(b[4]);
        g.fillRect(x - bw / 2, Math.min(yO, yC), bw, Math.max(1, Math.abs(yC - yO)));
        if (view.start + i === sel) {
          g.strokeStyle = "#f59e0b";
          g.strokeRect(x - step / 2, padT, step, ph);
        }
      });
      // X 轴时间
      g.fillStyle = "#8b9bb4";
      var tickEvery = Math.max(1, Math.round(view.count / 6));
      vis.forEach(function (b, i) {
        if (i % tickEvery) return;
        g.fillText(hhmm(b[0]), Math.min(i * step, pw - 32), H - 9);
      });
    }
    function showInfo(i) {
      if (i < 0 || i >= bars.length) { info.textContent = ""; return; }
      var b = bars[i];
      info.textContent = hhmm(b[0]) + " 开" + b[1].toFixed(2) + " 高" + b[2].toFixed(2) +
        " 低" + b[3].toFixed(2) + " 收" + b[4].toFixed(2);
    }
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        tf = parseInt(btn.getAttribute("data-tf"), 10);
        btns.forEach(function (x) { x.classList.toggle("on", x === btn); });
        bars = agg(data.bars, tf);
        view = { start: 0, count: bars.length }; sel = -1; info.textContent = "";
        draw();
      });
    });
    // 指针: 单指拖动平移 / 点按选 bar; 双指捏合缩放; 滚轮缩放
    var ptrs = {}, downX = 0, downStart = 0, moved = false, pinchD = 0, pinchCount = 0;
    cv.addEventListener("pointerdown", function (e) {
      cv.setPointerCapture(e.pointerId);
      ptrs[e.pointerId] = e.clientX;
      var ids = Object.keys(ptrs);
      if (ids.length === 1) { downX = e.clientX; downStart = view.start; moved = false; }
      if (ids.length === 2) {
        pinchD = Math.abs(ptrs[ids[0]] - ptrs[ids[1]]); pinchCount = view.count;
      }
    });
    cv.addEventListener("pointermove", function (e) {
      if (!(e.pointerId in ptrs)) return;
      ptrs[e.pointerId] = e.clientX;
      var ids = Object.keys(ptrs);
      if (ids.length === 2 && pinchD > 0) {
        var d = Math.abs(ptrs[ids[0]] - ptrs[ids[1]]);
        if (d > 0) { view.count = Math.round(pinchCount * pinchD / d); draw(); }
        return;
      }
      var dx = e.clientX - downX;
      if (Math.abs(dx) > 4) moved = true;
      if (moved) {
        var step = (cv.clientWidth - 52) / view.count;
        view.start = Math.round(downStart - dx / step);
        draw();
      }
    });
    function up(e) {
      var wasPinch = Object.keys(ptrs).length > 1;
      delete ptrs[e.pointerId];
      if (!moved && !wasPinch) {
        var r = cv.getBoundingClientRect();
        var step = (cv.clientWidth - 52) / view.count;
        sel = view.start + Math.floor((e.clientX - r.left) / step);
        sel = Math.max(0, Math.min(bars.length - 1, sel));
        showInfo(sel); draw();
      }
    }
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", function (e) { delete ptrs[e.pointerId]; });
    cv.addEventListener("wheel", function (e) {
      e.preventDefault();
      view.count = Math.round(view.count * (e.deltaY > 0 ? 1.2 : 0.83));
      draw();
    }, { passive: false });
    cv.addEventListener("dblclick", function () {
      view = { start: 0, count: bars.length }; sel = -1; info.textContent = ""; draw();
    });
    root.__ichDraw = draw;
    draw();
  }

  function init() {
    document.querySelectorAll(".spx-ichart").forEach(setup);
  }
  window.__spxIChart = { init: init };
  window.addEventListener("resize", function () {
    document.querySelectorAll(".spx-ichart").forEach(function (r) {
      if (r.__ichDraw) r.__ichDraw();
    });
  });
  // all.html 切 tab 后隐藏面板变可见: 点击任意处后补绘一次 (canvas 宽度为 0 时 draw 跳过)
  document.addEventListener("click", function () {
    setTimeout(function () {
      document.querySelectorAll(".spx-ichart").forEach(function (r) {
        if (r.__ichDraw) r.__ichDraw();
      });
    }, 60);
  }, true);
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
