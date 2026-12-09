"use strict";
// Street-map style 2D map (Web Mercator tiles from the OPC's /tiles cache), with node and zone pins
// at GPS positions, coloured by live status, and the phone's GPS dot with its accuracy circle.
// Drag to pan, pinch / wheel / double-tap to zoom. No external libraries.

(function () {
  const TILE = 256;
  const escMap = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const worldX = (lon, z) => ((lon + 180) / 360) * TILE * 2 ** z;
  const worldY = (lat, z) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z; };
  const lonOf = (x, z) => (x / (TILE * 2 ** z)) * 360 - 180;
  const latOf = (y, z) => { const n = Math.PI - (2 * Math.PI * y) / (TILE * 2 ** z); return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

  function AstraMap(container, opts) {
    this.c = container;
    this.opts = opts || {};
    this.data = null;
    this.lat = 49.3017; this.lon = -123.1417; this.z = 15;
    this.minZ = 12; this.maxZ = 19;
    this.pos = null; this.selected = null; this.show = { nodes: true, zones: true, landmarks: true };
    this.c.classList.add("amap");
    this.c.innerHTML = `<div class="amap-tiles amap-base"></div><div class="amap-tiles amap-back"></div><div class="amap-tiles amap-front"></div><div class="amap-overlay"><div class="amap-acc" hidden></div><div class="amap-me" hidden></div></div><div class="amap-layer"></div>
      <div class="amap-zoom"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">−</button></div>
      <div class="amap-attr"></div>`;
    this.back = this.c.querySelector(".amap-back");
    this.tiles = this.c.querySelector(".amap-front");
    this.backEls = new Map();
    this.base = this.c.querySelector(".amap-base");
    this.baseEls = new Map();
    this._raf = 0; this._anim = 0; this._pinSig = "";
    this.layer = this.c.querySelector(".amap-layer");
    this.me = this.c.querySelector(".amap-me");
    this.acc = this.c.querySelector(".amap-acc");
    this.tileEls = new Map();
    this.c.querySelectorAll(".amap-zoom button").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      this.animateZoom(+b.dataset.z, this.c.clientWidth / 2, this.c.clientHeight / 2);
    }));
    this._gestures();
    new ResizeObserver(() => this._render()).observe(this.c);
  }

  // --- data -------------------------------------------------------------------
  AstraMap.prototype.update = function (data) {
    const first = !this.data;
    this.data = data;
    this._dataRev = (this._dataRev || 0) + 1;
    this.maxZ = data.max_zoom || 19;
    this.c.querySelector(".amap-attr").textContent = data.attribution || "";
    if (first) this.fitAll();
    else this._render();
  };

  AstraMap.prototype.items = function () {
    if (!this.data) return [];
    const out = [];
    if (this.show.nodes) for (const n of this.data.nodes) out.push({ kind: "node", key: n.key, state: n.state, pin: n.pin, n });
    if (this.show.zones) for (const z of this.data.zones) out.push({ kind: "zone", key: z.code, state: z.state, pin: z.pin, z });
    if (this.show.landmarks && this.data.landmarks) for (const l of this.data.landmarks) out.push({ kind: "landmark", key: l.key, state: "", pin: l.pin, lm: l });
    return out;
  };

  AstraMap.prototype.fitAll = function () {
    const pts = this.items().filter((i) => i.pin).map((i) => i.pin);
    if (this.pos) pts.push(this.pos);
    let s, w, n, e;
    if (pts.length) {
      s = Math.min(...pts.map((p) => p.lat)); n = Math.max(...pts.map((p) => p.lat));
      w = Math.min(...pts.map((p) => p.lon)); e = Math.max(...pts.map((p) => p.lon));
    } else if (this.data && this.data.bbox) [s, w, n, e] = this.data.bbox;
    else { this._render(); return; }
    this.lat = (s + n) / 2; this.lon = (w + e) / 2;
    const W = this.c.clientWidth || 800, H = this.c.clientHeight || 600;
    let z = this.maxZ;
    // Leave room for pin labels (they extend to the right of each pin).
    while (z > this.minZ && (worldX(e, z) - worldX(w, z) > W * 0.5 || worldY(s, z) - worldY(n, z) > H * 0.75)) z -= 0.25;
    this.lon = lonOf(worldX(this.lon, z) + W * 0.12, z);
    this.z = Math.min(z, 18);
    this._render();
  };

  AstraMap.prototype.setPosition = function (p) { this.pos = p; this._renderPins(); };

  AstraMap.prototype.centerOnMe = function () {
    if (!this.pos) return false;
    this.lat = this.pos.lat; this.lon = this.pos.lon; this.z = Math.max(this.z, 17);
    this._render();
    return true;
  };

  AstraMap.prototype.select = function (key) { this.selected = key; this._pinSig = ""; this._renderPins(); };

  AstraMap.prototype.latLonAt = function (clientX, clientY) {
    const r = this.c.getBoundingClientRect();
    const cx = worldX(this.lon, this.z) + (clientX - r.left - this.c.clientWidth / 2);
    const cy = worldY(this.lat, this.z) + (clientY - r.top - this.c.clientHeight / 2);
    return { lat: latOf(cy, this.z), lon: lonOf(cx, this.z) };
  };

  // --- rendering ----------------------------------------------------------------
  AstraMap.prototype._screen = function (lat, lon) {
    return { x: worldX(lon, this.z) - worldX(this.lon, this.z) + this.c.clientWidth / 2, y: worldY(lat, this.z) - worldY(this.lat, this.z) + this.c.clientHeight / 2 };
  };

  // Coalesce many gesture events into one render per animation frame.
  AstraMap.prototype.schedule = function () {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this._render(true); });
  };

  AstraMap.prototype.stopMotion = function () { if (this._anim) { cancelAnimationFrame(this._anim); this._anim = 0; } };

  // Eased zoom for buttons and double-tap, keeping the point (sx, sy) fixed.
  AstraMap.prototype.animateZoom = function (dz, sx, sy, ms) {
    this.stopMotion();
    const z0 = this.z, z1 = Math.max(this.minZ, Math.min(this.maxZ, z0 + dz)), t0 = performance.now(), dur = ms || 250;
    if (z1 === z0) return;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      this._zoomAt(z0 + (z1 - z0) * e - this.z, sx, sy, true);
      this._render(true);
      this._anim = k < 1 ? requestAnimationFrame(step) : 0;
      if (k >= 1) this._render();
    };
    this._anim = requestAnimationFrame(step);
  };

  // Glide after a flick, slowing down smoothly.
  AstraMap.prototype.glide = function (vx, vy) {
    this.stopMotion();
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(40, t - last); last = t;
      const f = Math.pow(0.992, dt);
      vx *= f; vy *= f;
      if (Math.hypot(vx, vy) < 0.02) { this._anim = 0; this._render(); return; }
      this.lon = lonOf(worldX(this.lon, this.z) - vx * dt, this.z);
      this.lat = latOf(worldY(this.lat, this.z) - vy * dt, this.z);
      this._render(true);
      this._anim = requestAnimationFrame(step);
    };
    this._anim = requestAnimationFrame(step);
  };

  AstraMap.prototype._render = function (moving) {
    // LCN copy of the FVR2 map (AIS dashboard/static/map.js): tile URL comes from opts.tileUrl.
    // Keep the centre over the site area (tiles exist only there), so the map can never be lost off-screen.
    const bb = this.data && this.data.bbox;
    if (bb) { this.lat = Math.min(bb[2], Math.max(bb[0], this.lat)); this.lon = Math.min(bb[3], Math.max(bb[1], this.lon)); }
    this._renderTiles();
    this._renderPins(moving);
  };

  AstraMap.prototype._renderTiles = function () {
    const W = this.c.clientWidth;
    if (!W) return;
    const top = Math.min(this.opts.tileMaxZ || this.maxZ, this.maxZ);
    const tz = Math.max(this.minZ, Math.min(top, Math.round(this.z)));
    this._tileLevel(this.tiles, this.tileEls, tz);
    if (tz - 1 >= this.minZ) this._tileLevel(this.back, this.backEls, tz - 1);
    else { for (const img of this.backEls.values()) img.remove(); this.backEls.clear(); }
    // Coarsest level underneath everything: a gap in the sharper levels shows a blurrier map, never a blank.
    if (tz - 2 >= this.minZ) this._tileLevel(this.base, this.baseEls, this.minZ);
    else { for (const img of this.baseEls.values()) img.remove(); this.baseEls.clear(); }
  };

  AstraMap.prototype._tileLevel = function (box, els, tz) {
    const W = this.c.clientWidth, H = this.c.clientHeight;
    const k = 2 ** (this.z - tz), size = TILE * k;
    const cx = worldX(this.lon, tz) * k, cy = worldY(this.lat, tz) * k;
    const x0 = Math.floor((cx - W / 2) / size), x1 = Math.floor((cx + W / 2) / size);
    const y0 = Math.floor((cy - H / 2) / size), y1 = Math.floor((cy + H / 2) / size);
    const keep = new Set(), n = 2 ** tz;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      if (y < 0 || y >= n) continue;
      const xx = ((x % n) + n) % n, key = `${tz}/${xx}/${y}`;
      keep.add(key);
      let img = els.get(key);
      if (!img) {
        img = document.createElement("img");
        img.className = "amap-tile"; img.alt = ""; img.draggable = false; img.decoding = "async";
        img.onload = () => img.classList.add("loaded");
        img.onerror = () => img.classList.add("missing");
        img.src = (this.opts.tileUrl || "/tiles/{z}/{x}/{y}.png").replace("{z}", tz).replace("{x}", xx).replace("{y}", y);
        box.appendChild(img);
        els.set(key, img);
      }
      // transform instead of left/top: composited by the GPU, no layout per frame.
      img.style.transform = `translate3d(${x * size - cx + W / 2}px, ${y * size - cy + H / 2}px, 0)`;
      img.style.width = img.style.height = `${size + 0.5}px`;
    }
    for (const [key, img] of els) if (!keep.has(key)) { img.remove(); els.delete(key); }
  };

  AstraMap.prototype._renderPins = function (moving) {
    if (!this.c.clientWidth) return;
    const roomy = this.z >= 17;
    const sig = `${roomy}|${this.selected}|${this._dataRev || 0}|${this.show.nodes}${this.show.zones}${this.show.landmarks}`;
    if (sig === this._pinSig && this.layer.children.length === (this._pinPts || []).length) {
      const kids = this.layer.children;
      for (let i = 0; i < kids.length; i++) {
        const p = this._screen(this._pinPts[i].lat, this._pinPts[i].lon);
        kids[i].style.left = p.x + "px"; kids[i].style.top = p.y + "px";
      }
      this._renderMe();
      return;
    }
    this._pinSig = sig;
    this._pinPts = this.items().filter((i) => i.pin).map((i) => i.pin);
    // Only pinned items are drawn; unpinned ones are listed by the page (set-up list / sidebar).
    this.layer.innerHTML = this.items().filter((i) => i.pin).map((i) => {
      const p = this._screen(i.pin.lat, i.pin.lon), unplaced = false;
      const sel = this.selected === `${i.kind}:${i.key}`;
      let label, marker;
      if (i.kind === "node") {
        const full = roomy || sel;
        label = `<b>${escMap(i.key.replace("Node-", "Node "))}</b>${full && i.n.zone_names.length ? ` <span class="sub">${escMap(i.n.zone_names.join(" · "))}</span>` : ""}${i.n.down ? ` <em>${i.n.down} down</em>` : ""}`;
        marker = `<span class="sq">${escMap(i.key.replace("Node-", ""))}</span>`;
      } else if (i.kind === "landmark") {
        label = `<b>${escMap(i.lm.label)}</b>`;
        marker = `<span class="ico">${escMap(i.lm.icon || "📍")}</span>`;
      } else {
        const full = roomy || sel || unplaced, short = (i.z.technical || i.z.code).replace(/^Zone\s*/i, "Z");
        label = full ? `<b>${escMap(i.z.technical || i.z.code)}</b> ${escMap(i.z.name)}` : `<b>${escMap(short)}</b>`;
        marker = `<span class="dot"></span>`;
      }
      return `<button type="button" class="amap-pin ${i.kind} ${escMap(i.state)} ${unplaced ? "unplaced" : ""} ${sel ? "sel" : ""}" data-kind="${i.kind}" data-key="${escMap(i.key)}"
        style="left:${p.x}px;top:${p.y}px">${marker}<span class="lbl">${unplaced ? "not pinned · " : ""}${label}</span></button>`;
    }).join("");
    this._renderMe();
  };

  AstraMap.prototype._renderMe = function () {
    const me = this.pos && this._screen(this.pos.lat, this.pos.lon);
    this.me.hidden = this.acc.hidden = !me;
    if (me) {
      this.me.style.left = me.x + "px"; this.me.style.top = me.y + "px";
      const mpp = (156543.03392 * Math.cos((this.pos.lat * Math.PI) / 180)) / 2 ** this.z;
      const r = Math.max(6, (this.pos.acc || 0) / mpp);
      Object.assign(this.acc.style, { left: me.x + "px", top: me.y + "px", width: 2 * r + "px", height: 2 * r + "px" });
    }
  };

  AstraMap.prototype._zoomAt = function (dz, sx, sy, noRender) {
    const nz = Math.max(this.minZ, Math.min(this.maxZ, this.z + dz));
    if (nz === this.z) return;
    const W = this.c.clientWidth, H = this.c.clientHeight;
    const wx = worldX(this.lon, this.z) + (sx - W / 2), wy = worldY(this.lat, this.z) + (sy - H / 2);
    const lat = latOf(wy, this.z), lon = lonOf(wx, this.z);
    this.z = nz;
    // Keep the point under the finger / cursor fixed.
    this.lon = lonOf(worldX(lon, nz) - (sx - W / 2), nz);
    this.lat = latOf(worldY(lat, nz) - (sy - H / 2), nz);
    if (!noRender) this.schedule();
  };

  // --- gestures ---------------------------------------------------------------
  AstraMap.prototype._gestures = function () {
    const pts = new Map();
    let start = null, pinch = null, dragPin = null, lastTap = 0, track = [];
    const local = (e) => { const r = this.c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.c.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".amap-zoom")) return;
      this.c.setPointerCapture(e.pointerId);
      this.stopMotion();
      track = [];
      pts.set(e.pointerId, local(e));
      const pin = e.target.closest(".amap-pin");
      if (pts.size === 1) {
        start = { ...local(e), wx: worldX(this.lon, this.z), wy: worldY(this.lat, this.z), pin, t: Date.now() };
        dragPin = pin && this.opts.canDrag && this.opts.canDrag(pin.dataset.kind, pin.dataset.key) ? pin : null;
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z: this.z };
        dragPin = null;
      }
    });
    this.c.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const target = pinch.z + Math.log2(Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
        this._zoomAt(target - this.z, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (pts.size === 1 && start) {
        const p = local(e);
        if (dragPin) {
          if (Math.hypot(p.x - start.x, p.y - start.y) > 6) { dragPin.style.left = p.x + 13 + "px"; dragPin.style.top = p.y + "px"; dragPin.classList.add("dragging"); }
          return;
        }
        this.lon = lonOf(start.wx - (p.x - start.x), this.z);
        this.lat = latOf(start.wy - (p.y - start.y), this.z);
        const now = performance.now();
        track.push({ x: p.x, y: p.y, t: now });
        while (track.length > 2 && now - track[0].t > 100) track.shift();
        this.schedule();
      }
    });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      const p = local(e);
      const wasTap = start && pts.size === 1 && Math.hypot(p.x - start.x, p.y - start.y) < 8 && Date.now() - start.t < 600;
      pts.delete(e.pointerId);
      if (pts.size < 2 && pinch) {
        pinch = null;
        // Re-anchor the remaining finger at the new zoom, or the next move pans from the pre-pinch position and throws the map off site.
        const rest = [...pts.values()][0];
        start = rest ? { ...rest, wx: worldX(this.lon, this.z), wy: worldY(this.lat, this.z), pin: null, t: 0 } : null;
        dragPin = null;
        return;
      }
      if (dragPin && !wasTap && start) {
        const ll = this.latLonAt(e.clientX, e.clientY);
        this.opts.onPinMoved && this.opts.onPinMoved(dragPin.dataset.kind, dragPin.dataset.key, ll.lat, ll.lon);
      } else if (wasTap) {
        if (start.pin) this.opts.onPin && this.opts.onPin(start.pin.dataset.kind, start.pin.dataset.key);
        else if (Date.now() - lastTap < 350) this.animateZoom(1, p.x, p.y);
        else { const ll = this.latLonAt(e.clientX, e.clientY); this.opts.onTap && this.opts.onTap(ll.lat, ll.lon); }
        lastTap = Date.now();
      }
      else if (!dragPin && !pts.size && track.length > 1) {
        const a = track[0], b = track[track.length - 1], dt = b.t - a.t;
        if (dt >= 16 && performance.now() - b.t < 60) {
          let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
          const sp = Math.hypot(vx, vy), cap = 2.5;   // px/ms: caps a glide at about 300 px
          if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
          if (Math.hypot(vx, vy) > 0.25) this.glide(vx, vy);
        }
      }
      if (!pts.size) { start = null; dragPin = null; track = []; }
    };
    this.c.addEventListener("pointerup", end);
    this.c.addEventListener("pointercancel", end);
    // Wheel and trackpad: zoom in proportion to the scroll, so a trackpad pinch (ctrlKey) or a smooth wheel feels continuous.
    this.c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.stopMotion();
      const p = local(e);
      const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const dz = Math.max(-1, Math.min(1, -px * (e.ctrlKey ? 0.012 : 0.0025)));
      this._zoomAt(dz, p.x, p.y);
    }, { passive: false });
  };

  window.AstraMap = AstraMap;
})();
