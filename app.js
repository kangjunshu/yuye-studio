(() => {
  "use strict";

  const DATA = window.YUYE_STUDIO;
  if (!DATA || typeof window.gsap === "undefined") return;

  gsap.registerPlugin(ScrollTrigger, Flip, Draggable, Observer, MorphSVGPlugin, DrawSVGPlugin, InertiaPlugin);
  gsap.config({ nullTargetWarn: false });

  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mod = (n, m) => ((n % m) + m) % m;
  const isDark = () => root.dataset.mode === "dark";

  // === 1. 复刻首页深浅色切换、滚动毛玻璃与全屏导航/检索弹窗 ===
  const modeBtn = $("#mode");
  function setMode(dark) {
    root.dataset.mode = dark ? "dark" : "light";
    modeBtn.setAttribute("aria-label", dark ? "浅色模式" : "深色模式");
    try { localStorage.yuyeStudioMode = root.dataset.mode; } catch {}
  }
  setMode(isDark());
  modeBtn.addEventListener("click", () => setMode(!isDark()));

  addEventListener("scroll", () => {
    document.body.classList.toggle("scrolled", scrollY > 40);
  }, { passive: true });

  const navLinks = $$("nav a:not(:first-child)");
  ["gear", "works", "luts"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: "top 45%",
      end: "bottom 45%",
      onToggle: (self) => {
        if (!self.isActive) return;
        navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + id));
      }
    });
  });

  // 检索索引：全部 53 件器材 + 9 部作品 + 6 组调色
  const searchEntries = [
    ...DATA.gear.map((g) => ({ name: g.name, sub: `${g.cat} · ${g.sub}`, type: "gear", cat: g.cat, id: g.id })),
    ...DATA.works.map((w) => ({ name: w.title, sub: w.cat, type: "work", href: w.href })),
    ...DATA.luts.map((l) => ({ name: l.name, sub: "调色", type: "lut", id: l.id }))
  ];

  const dlg = $("dialog");
  const input = $("#search input");
  const results = $("#results");
  $$("#links a").forEach((a, i) => a.style.setProperty("--i", i));

  function renderSearch() {
    const term = input.value.trim().toLowerCase();
    results.replaceChildren();
    let shown = 0;
    for (const item of searchEntries) {
      if (term && !(item.name + item.sub).toLowerCase().includes(term)) continue;
      const a = document.createElement("a");
      a.href = item.href || "#";
      a.style.setProperty("--i", Math.min(5, shown + 1));
      a.textContent = item.name;
      const sm = document.createElement("small");
      sm.textContent = item.sub;
      a.append(sm);
      a.addEventListener("click", (e) => {
        if (item.type === "gear") {
          e.preventDefault();
          closeMenu();
          setTimeout(() => jumpToGear(item.cat, item.id), reduce ? 0 : 280);
        } else if (item.type === "lut") {
          e.preventDefault();
          closeMenu();
          setTimeout(() => {
            const lut = DATA.luts.find((x) => x.id === item.id);
            if (lut) applyLut(lut);
            document.getElementById("luts").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
          }, reduce ? 0 : 280);
        }
      });
      results.append(a);
      if (++shown >= 18) break;
    }
    if (!shown) results.textContent = "没有找到相关内容";
  }

  function openMenu(find) {
    if (dlg.open) return;
    $("#links").hidden = find;
    $("#search").hidden = !find;
    dlg.showModal();
    dlg.scrollTop = 0;
    if (find) {
      input.value = "";
      renderSearch();
      input.focus({ preventScroll: true });
    }
  }

  function closeMenu(now = false) {
    if (!dlg.open || (!now && dlg.classList.contains("closing"))) return;
    const done = () => { dlg.close(); dlg.classList.remove("closing"); };
    if (now || reduce) return done();
    dlg.classList.add("closing");
    setTimeout(done, 340);
  }

  $("#menu").onclick = () => openMenu(false);
  $("#find").onclick = () => openMenu(true);
  $("#close").onclick = () => closeMenu();
  dlg.oncancel = (e) => { e.preventDefault(); closeMenu(); };
  $("#links").addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute("href");
    if (href.startsWith("#")) {
      e.preventDefault();
      closeMenu();
      setTimeout(() => document.querySelector(href)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }), reduce ? 0 : 310);
    }
  });
  input.oninput = renderSearch;
  input.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) results.querySelector("a")?.click(); };
  addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dlg.open) closeMenu(true);
      openMenu(true);
    }
  });

  // === 1.5 Vaso 程序化液态玻璃折射滤镜引擎 (SVG feImage + feDisplacementMap) ===
  let orbSize = 400;
  function makeCircleDisplacementMap(size, magStrength, bezelStart, bezelStrength) {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const img = g.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    for (let y = 0; y < size; y++) {
      const ny = (y + 0.5 - half) / half;
      for (let x = 0; x < size; x++) {
        const nx = (x + 0.5 - half) / half;
        const r = Math.hypot(nx, ny);
        const p = (y * size + x) * 4;
        if (r >= 1) {
          data[p] = 128;
          data[p + 1] = 128;
          data[p + 2] = 0;
          data[p + 3] = 255;
          continue;
        }
        const mag = magStrength * (1 - r * r);
        let dx = -nx * mag;
        let dy = -ny * mag;
        if (r > bezelStart) {
          const t = (r - bezelStart) / (1 - bezelStart);
          const rim = Math.pow(t, 2.15) * Math.sqrt(Math.max(0.05, 1 - t * t * 0.55)) * bezelStrength;
          const invR = 1 / (r || 1);
          dx += -nx * invR * rim;
          dy += -ny * invR * rim;
        }
        dx = Math.max(-1, Math.min(1, dx));
        dy = Math.max(-1, Math.min(1, dy));
        data[p] = Math.round(128 + dx * 127);
        data[p + 1] = Math.round(128 + dy * 127);
        data[p + 2] = 255;
        data[p + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }

  function makePillDisplacementMap(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const img = g.createImageData(w, h);
    const data = img.data;
    const rad = h * 0.5;
    const segHalf = Math.max(0, w * 0.5 - rad);
    for (let y = 0; y < h; y++) {
      const py = y + 0.5 - h * 0.5;
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - w * 0.5;
        const cx = Math.max(-segHalf, Math.min(segHalf, px));
        const ox = px - cx;
        const oy = py;
        const d = Math.hypot(ox, oy);
        const p = (y * w + x) * 4;
        if (d >= rad) {
          data[p] = 128;
          data[p + 1] = 128;
          data[p + 2] = 0;
          data[p + 3] = 255;
          continue;
        }
        const rn = d / rad;
        let dx = -(px / (w * 0.5)) * 0.08 * (1 - rn * rn);
        let dy = -(py / rad) * 0.12 * (1 - rn * rn);
        if (rn > 0.58) {
          const t = (rn - 0.58) / 0.42;
          const rim = Math.pow(t, 2.0) * 0.85;
          const invD = 1 / (d || 1);
          dx += -ox * invD * rim;
          dy += -oy * invD * rim;
        }
        dx = Math.max(-1, Math.min(1, dx));
        dy = Math.max(-1, Math.min(1, dy));
        data[p] = Math.round(128 + dx * 127);
        data[p + 1] = Math.round(128 + dy * 127);
        data[p + 2] = 255;
        data[p + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }

  function makeVasoFilterMarkup(id, w, h, href, scale) {
    return `<filter id="${id}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="0" y="0" width="${w}" height="${h}">` +
      `<feImage x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map" href="${href}"></feImage>` +
      `<feColorMatrix in="map" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0" result="mask"></feColorMatrix>` +
      `<feGaussianBlur in="SourceGraphic" stdDeviation="0" result="source"></feGaussianBlur>` +
      `<feDisplacementMap scale="${scale}" in="source" in2="map" xChannelSelector="R" yChannelSelector="G" result="refracted"></feDisplacementMap>` +
      `<feComposite in="refracted" in2="mask" operator="in"></feComposite>` +
      `</filter>`;
  }

  let cachedLutLensHref = "";
  let cachedPillHref = "";
  function initVasoFilters() {
    const defs = $("#vaso-defs defs");
    if (!defs) return;
    orbSize = innerWidth < 700
      ? Math.round(Math.min(innerWidth * 0.86, 344))
      : Math.round(Math.min(Math.max(360, Math.min(innerWidth, innerHeight) * 0.54), 500));
    root.style.setProperty("--orb-size", orbSize + "px");
    if (!cachedLutLensHref) cachedLutLensHref = makeCircleDisplacementMap(164, 0.28, 0.72, 0.92);
    const pillW = innerWidth < 700 ? 204 : 228;
    const pillH = innerWidth < 700 ? 38 : 42;
    cachedPillHref = makePillDisplacementMap(pillW, pillH);
    const orbHref = makeCircleDisplacementMap(orbSize, 0.22, 0.78, 0.94);
    defs.innerHTML =
      makeVasoFilterMarkup("vaso-orb", orbSize, orbSize, orbHref, 34) +
      makeVasoFilterMarkup("vaso-lut-lens", 164, 164, cachedLutLensHref, 34) +
      makeVasoFilterMarkup("vaso-pill", pillW, pillH, cachedPillHref, 16);
  }
  initVasoFilters();
  let vasoResizeT = 0;
  addEventListener("resize", () => {
    clearTimeout(vasoResizeT);
    vasoResizeT = setTimeout(initVasoFilters, 180);
  });

  // === 2. 响应分类与旋转速度的光学流光光环画布 (#aura) ===
  const CAT_COLORS = {
    "影像": [56, 152, 255],
    "音频": [112, 118, 255],
    "数码": [132, 198, 255],
    "存储": [42, 208, 214],
    "出行": [74, 214, 158],
    "充电": [238, 178, 86]
  };
  let targetRGB = CAT_COLORS["影像"].slice();
  let curRGB = targetRGB.slice();
  let spinEnergy = 0;

  function initAura() {
    const canvas = $("#aura");
    if (!canvas || reduce) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, dpr = 1, t = 0;
    let ax = 0.5, ay = 0.46, tx = 0.5, ty = 0.46;
    let visible = true;

    ScrollTrigger.create({
      trigger: "#gear",
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        visible = self.isActive;
        const gEl = document.getElementById("gear");
        if (gEl) gEl.classList.toggle("is-offscreen", !self.isActive);
      }
    });

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 1.35);
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    addEventListener("resize", resize);
    addEventListener("pointermove", (e) => {
      tx = e.clientX / innerWidth;
      ty = e.clientY / innerHeight;
    }, { passive: true });

    gsap.ticker.add((_, deltaMS) => {
      if (!visible || document.hidden) return;
      const dt = Math.min(0.05, deltaMS / 1000);
      t += dt;
      ax += (tx - ax) * 0.04;
      ay += (ty - ay) * 0.04;
      spinEnergy *= Math.exp(-dt * 4);
      for (let i = 0; i < 3; i++) curRGB[i] += (targetRGB[i] - curRGB[i]) * 0.06;
      const [r, g, b] = curRGB.map(Math.round);
      const dark = isDark();
      const cx = w * (0.5 + (ax - 0.5) * 0.08);
      const cy = h * (0.48 + (ay - 0.5) * 0.06);
      const rad = orbSize * 0.5 * (1 + 0.015 * Math.sin(t * 0.9) + Math.min(0.05, spinEnergy * 0.04));

      ctx.clearRect(0, 0, w, h);

      // 柔和大气光晕（保留背景光效，不绘制多余外圈）
      const wash = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad * 2.15);
      wash.addColorStop(0, `rgba(${r},${g},${b},${dark ? 0.22 : 0.14})`);
      wash.addColorStop(0.52, `rgba(${r},${g},${b},${dark ? 0.075 : 0.05})`);
      wash.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
    });
  }
  initAura();

  // === 3. 器材：3D 透明底轮盘 + 镜面地面 + Flip 全景阵列 ===
  const showroom = $("#gear");
  const gearDial = $("#gear-dial");
  const gearTabs = $("#gear-tabs");
  const viewToggle = $("#view-toggle");
  const gearStage = $("#gear-stage");
  const gearTrack = $("#gear-track");
  const gearName = $("#gear-name");
  const gearSub = $("#gear-sub");
  const gearDock = $("#gear-dock");

  let activeCat = DATA.gearCategories[0];
  let catItems = [];
  let slideEls = [];
  let floatEls = [];
  let dockBtns = [];
  let isGrid = false;
  let gPos = 0, gTarget = 0, gActiveIdx = -1;
  let gDragMoved = false, gDragging = false;
  let gStepX = 360;
  let activeBreath = null;
  let pointerNX = 0, pointerNY = 0;

  let gDirty = true;
  if (!reduce && finePointer) {
    gearStage.addEventListener("pointermove", (e) => {
      if (isGrid) return;
      const r = gearStage.getBoundingClientRect();
      pointerNX = (e.clientX - r.left) / r.width - 0.5;
      pointerNY = (e.clientY - r.top) / r.height - 0.5;
      gDirty = true;
    });
    gearStage.addEventListener("pointerleave", () => {
      pointerNX = 0; pointerNY = 0;
      gDirty = true;
    });
  }

  function measureGear() {
    gStepX = innerWidth < 700 ? Math.max(205, innerWidth * 0.56) : Math.min(390, innerWidth * 0.27);
    gDirty = true;
  }
  measureGear();
  addEventListener("resize", measureGear);

  function shortestDelta(i, pos, count) {
    if (count < 4) return i - pos;
    const half = count / 2;
    return mod(i - pos + half, count) - half;
  }

  function setActiveGearUI(idx, animate = true) {
    if (idx === gActiveIdx || !catItems[idx]) return;
    gActiveIdx = idx;
    const item = catItems[idx];
    gearName.textContent = item.name;
    gearSub.textContent = item.sub;
    if (animate && !reduce) {
      gsap.fromTo([gearName, gearSub], { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.36, stagger: 0.04, ease: "power3.out", overwrite: true });
    }
    dockBtns.forEach((b, i) => {
      const on = i === idx;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on);
    });
    const activeDock = dockBtns[idx];
    if (activeDock) {
      const left = activeDock.offsetLeft - gearDock.clientWidth / 2 + activeDock.offsetWidth / 2;
      gearDock.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
    }
    if (activeBreath) { activeBreath.kill(); activeBreath = null; }
    if (!reduce && !isGrid && floatEls[idx]) {
      activeBreath = gsap.to(floatEls[idx], { y: -8, duration: 3.1, ease: "sine.inOut", yoyo: true, repeat: -1 });
    }
  }

  function renderGearFrame(force = false) {
    if (isGrid) return;
    const count = slideEls.length;
    if (!count) return;
    const prev = gPos;
    if (!gDragging) {
      if (gPos !== gTarget) {
        gPos += (gTarget - gPos) * (reduce ? 1 : 0.12);
        if (Math.abs(gTarget - gPos) < 0.0008) gPos = gTarget;
      }
    }
    const moved = Math.abs(gPos - prev) > 0.0001;
    if (!force && !moved && !gDirty && !gDragging && gActiveIdx !== -1) return;
    gDirty = false;
    spinEnergy = Math.min(1.5, Math.max(spinEnergy, Math.abs(gPos - prev) * 14));
    const idx = count < 4 ? Math.max(0, Math.min(count - 1, Math.round(gPos))) : mod(Math.round(gPos), count);

    for (let i = 0; i < count; i++) {
      const el = slideEls[i];
      const d = shortestDelta(i, gPos, count);
      const absD = Math.abs(d);
      if (absD > 2.45) { el.style.visibility = "hidden"; continue; }
      el.style.visibility = "visible";
      const focus = Math.exp(-(absD * absD) * 1.18);
      const tx = d * gStepX;
      const tz = -absD * (innerWidth < 700 ? 140 : 210);
      let ry = -gsap.utils.clamp(-2, 2, d) * 24;
      let rx = 0;
      const isCenter = i === idx;
      if (isCenter && !reduce && finePointer && !gDragging) {
        ry += pointerNX * 20;
        rx += -pointerNY * 13;
      }
      const scale = 0.56 + 0.44 * focus;
      const op = gsap.utils.clamp(0, 1, 0.14 + 0.86 * focus);
      const useBlur = !reduce && finePointer && innerWidth >= 760;
      const blur = !useBlur || absD < 0.2 ? 0 : Math.min(2.2, (1 - focus) * 2.4);
      el.classList.toggle("is-active", isCenter);
      el.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), -50%, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(Math.round(focus * 100));
      el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
    }
    setActiveGearUI(idx);
  }
  gsap.ticker.add(() => renderGearFrame(false));

  // macOS Dock 放大动效
  if (!reduce && finePointer) {
    gearDock.addEventListener("pointermove", (e) => {
      const mx = e.clientX;
      dockBtns.forEach((btn) => {
        const r = btn.getBoundingClientRect();
        const dist = Math.abs(mx - (r.left + r.width / 2));
        const s = dist < 110 ? 1 + 0.42 * Math.pow(1 - dist / 110, 1.6) : 1;
        gsap.to(btn, { scale: s, y: -(s - 1) * 14, duration: 0.18, ease: "power2.out", overwrite: true });
      });
    });
    gearDock.addEventListener("pointerleave", () => {
      dockBtns.forEach((btn) => gsap.to(btn, { scale: 1, y: 0, duration: 0.28, ease: "power3.out", overwrite: true }));
    });
  }

  function toggleViewMode(forceGrid, centerIdx = null) {
    const next = typeof forceGrid === "boolean" ? forceGrid : !isGrid;
    if (next === isGrid) return;
    if (activeBreath) { activeBreath.kill(); activeBreath = null; }
    floatEls.forEach((el) => gsap.set(el, { y: 0 }));

    // 确保所有 slide 先处于可见状态以便 Flip 读取精确位置
    const state = Flip.getState(slideEls);
    isGrid = next;
    showroom.classList.toggle("is-grid", isGrid);
    root.classList.toggle("no-snap", isGrid);
    viewToggle.setAttribute("aria-pressed", String(isGrid));

    if (isGrid) {
      slideEls.forEach((el) => {
        el.style.visibility = "visible";
        el.style.transform = "";
        el.style.opacity = "";
        el.style.filter = "";
        el.style.zIndex = "";
      });
    } else {
      if (centerIdx !== null) {
        gPos = centerIdx;
        gTarget = centerIdx;
        gActiveIdx = -1;
      }
      renderGearFrame(true);
    }

    if (!reduce) {
      Flip.from(state, {
        duration: 0.58,
        ease: "power3.inOut",
        stagger: 0.015,
        simple: true,
        onComplete: () => {
          ScrollTrigger.refresh();
          if (!isGrid) renderGearFrame(true);
        }
      });
    } else {
      ScrollTrigger.refresh();
    }
  }
  viewToggle.addEventListener("click", () => toggleViewMode());

  function loadCategory(cat, animate = true, initialIdx = 0) {
    activeCat = cat;
    catItems = DATA.gear.filter((g) => g.cat === cat);
    targetRGB = (CAT_COLORS[cat] || CAT_COLORS["影像"]).slice();
    spinEnergy = 0.85;
    gPos = initialIdx;
    gTarget = initialIdx;
    gActiveIdx = -1;

    spinDialToCat(cat, animate);

    gearTrack.innerHTML = catItems
      .map(
        (item, i) => `
        <figure class="gear-slide" data-idx="${i}" data-id="${item.id}">
          <div class="gear-float">
            <img class="hero-img" src="${item.img}" alt="${item.alt}" draggable="false">
            <img class="gear-reflect" src="${item.img}" alt="" aria-hidden="true" draggable="false">
          </div>
          <figcaption class="grid-label">${item.name}</figcaption>
        </figure>`
      )
      .join("");

    slideEls = $$(".gear-slide", gearTrack);
    floatEls = $$(".gear-float", gearTrack);
    slideEls.forEach((el, i) => {
      el.addEventListener("click", () => {
        if (isGrid) {
          toggleViewMode(false, i);
          return;
        }
        if (gDragMoved) return;
        const d = shortestDelta(i, gPos, catItems.length);
        if (Math.abs(d) > 0.25) {
          gTarget = catItems.length < 4 ? i : gPos + d;
        }
      });
    });

    gearDock.innerHTML = catItems
      .map(
        (item, i) => `
        <button type="button" class="dock-item${i === initialIdx ? " is-active" : ""}" data-idx="${i}" role="tab" aria-label="${item.name}" title="${item.name}">
          <img src="${item.img}" alt="" draggable="false">
        </button>`
      )
      .join("");
    dockBtns = $$(".dock-item", gearDock);
    dockBtns.forEach((btn, i) => {
      btn.addEventListener("click", () => {
        if (catItems.length < 4) gTarget = i;
        else gTarget = gPos + shortestDelta(i, gPos, catItems.length);
      });
    });

    if (!isGrid) renderGearFrame(true);
    setActiveGearUI(initialIdx, animate);
    if (animate && !reduce && !isGrid) {
      gsap.fromTo(gearTrack, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out" });
    }
    ScrollTrigger.refresh();
  }

  function jumpToGear(cat, id) {
    const idx = DATA.gear.filter((g) => g.cat === cat).findIndex((g) => g.id === id);
    const targetIdx = idx >= 0 ? idx : 0;
    if (isGrid) toggleViewMode(false, targetIdx);
    if (cat !== activeCat) loadCategory(cat, true, targetIdx);
    else gTarget = catItems.length < 4 ? targetIdx : gPos + shortestDelta(targetIdx, gPos, catItems.length);
    document.getElementById("gear").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }

  // iPhone 相机式三格液态玻璃分类滚轮
  const dialCats = DATA.gearCategories;
  const dialCount = dialCats.length;
  let dialPos = 0;
  let dialStep = innerWidth < 700 ? 66 : 74;
  let dialTween = null;
  let dialDragMoved = false;

  gearTabs.innerHTML = dialCats
    .map((cat, i) => `<button type="button" class="gear-tab${i === 0 ? " is-active" : ""}" data-idx="${i}" data-cat="${cat}" role="tab" aria-selected="${i === 0}">${cat}</button>`)
    .join("");
  const dialBtns = $$(".gear-tab", gearTabs);

  function renderDial() {
    const half = dialCount / 2;
    for (let i = 0; i < dialCount; i++) {
      const tab = dialBtns[i];
      const d = mod(i - dialPos + half, dialCount) - half;
      const absD = Math.abs(d);
      if (absD > 1.55) {
        tab.style.visibility = "hidden";
        tab.style.pointerEvents = "none";
        continue;
      }
      tab.style.visibility = "visible";
      const tx = d * dialStep;
      const focus = Math.max(0, 1 - absD);
      const sc = 0.86 + 0.20 * focus;
      const op = absD <= 1.05 ? (0.46 + 0.54 * focus) : Math.max(0, 0.46 * (1 - (absD - 1.05) / 0.45));
      tab.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${sc.toFixed(3)})`;
      tab.style.opacity = op.toFixed(3);
      tab.style.pointerEvents = absD < 1.25 ? "auto" : "none";
      const on = absD < 0.35;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
    }
  }

  function spinDialToCat(cat, animate = true) {
    const idx = dialCats.indexOf(cat);
    if (idx < 0) return;
    if (dialTween) { dialTween.kill(); dialTween = null; }
    const half = dialCount / 2;
    const d = mod(idx - dialPos + half, dialCount) - half;
    const target = dialPos + d;
    if (!animate || reduce || Math.abs(d) < 0.001) {
      dialPos = idx;
      renderDial();
      return;
    }
    const p = { v: dialPos };
    dialTween = gsap.to(p, {
      v: target,
      duration: 0.48,
      ease: "power3.out",
      onUpdate: () => { dialPos = p.v; renderDial(); },
      onComplete: () => { dialPos = idx; dialTween = null; renderDial(); }
    });
  }
  addEventListener("resize", () => {
    dialStep = innerWidth < 700 ? 66 : 74;
    renderDial();
  });
  renderDial();

  gearTabs.addEventListener("click", (e) => {
    if (dialDragMoved) return;
    const btn = e.target.closest(".gear-tab");
    if (!btn || btn.dataset.cat === activeCat) return;
    loadCategory(btn.dataset.cat, true, 0);
  });

  const dialProxy = document.createElement("div");
  let dialStartPos = 0;
  Draggable.create(dialProxy, {
    type: "x",
    trigger: gearDial,
    minimumMovement: 4,
    onPress() {
      if (dialTween) { dialTween.kill(); dialTween = null; }
      dialStartPos = dialPos;
      dialDragMoved = false;
      gearDial.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) dialDragMoved = true;
      dialPos = dialStartPos - this.x / dialStep;
      renderDial();
    },
    onRelease() {
      gearDial.classList.remove("is-dragging");
      gsap.set(dialProxy, { x: 0 });
      const idx = mod(Math.round(dialPos), dialCount);
      const nextCat = dialCats[idx];
      if (nextCat !== activeCat) loadCategory(nextCat, true, 0);
      else spinDialToCat(nextCat, true);
      setTimeout(() => { dialDragMoved = false; }, 0);
    }
  });

  Observer.create({
    target: gearDial,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        if (dialTween) { dialTween.kill(); dialTween = null; }
        dialPos += self.deltaX / (dialStep * 1.4);
        renderDial();
        clearTimeout(gearDial._t);
        gearDial._t = setTimeout(() => {
          const idx = mod(Math.round(dialPos), dialCount);
          const nextCat = dialCats[idx];
          if (nextCat !== activeCat) loadCategory(nextCat, true, 0);
          else spinDialToCat(nextCat, true);
        }, 120);
      }
    }
  });

  function stepGear(dir) {
    if (isGrid) return;
    const count = catItems.length;
    gTarget = count < 4 ? Math.max(0, Math.min(count - 1, Math.round(gTarget) + dir)) : Math.round(gTarget) + dir;
  }
  $("#gear-prev").addEventListener("click", () => stepGear(-1));
  $("#gear-next").addEventListener("click", () => stepGear(1));

  const gearProxy = document.createElement("div");
  let gStartPos = 0;
  Draggable.create(gearProxy, {
    type: "x",
    trigger: gearStage,
    minimumMovement: 4,
    onPress() {
      if (isGrid) return;
      gStartPos = gPos;
      gDragging = true;
      gDragMoved = false;
      gearStage.classList.add("is-dragging");
    },
    onDrag() {
      if (isGrid) return;
      if (Math.abs(this.x) > 5) gDragMoved = true;
      const raw = gStartPos - this.x / gStepX;
      gPos = catItems.length < 4 ? gsap.utils.clamp(-0.25, catItems.length - 0.75, raw) : raw;
      gTarget = gPos;
    },
    onRelease() {
      if (!gDragging) return;
      gDragging = false;
      gearStage.classList.remove("is-dragging");
      const s = Math.round(gPos);
      gTarget = catItems.length < 4 ? gsap.utils.clamp(0, catItems.length - 1, s) : s;
      gsap.set(gearProxy, { x: 0 });
    }
  });

  Observer.create({
    target: gearStage,
    type: "wheel",
    onWheel: (self) => {
      if (isGrid) return;
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        const next = gTarget + self.deltaX / (gStepX * 0.9);
        gTarget = catItems.length < 4 ? gsap.utils.clamp(0, catItems.length - 1, next) : next;
        clearTimeout(gearStage._t);
        gearStage._t = setTimeout(() => {
          const s = Math.round(gTarget);
          gTarget = catItems.length < 4 ? gsap.utils.clamp(0, catItems.length - 1, s) : s;
        }, 120);
      }
    }
  });

  addEventListener("keydown", (e) => {
    if (dlg.open || scrollY > innerHeight * 0.7 || isGrid) return;
    if (e.key === "ArrowLeft") stepGear(-1);
    if (e.key === "ArrowRight") stepGear(1);
  });

  loadCategory(DATA.gearCategories[0], false, 0);

  // === 4. 作品：davidguba 式 WebGL2 凸镜放大轮播 + 色散光感 + 电影杂色 ===
  const filmStage = $("#film-stage");
  const filmTrack = $("#film-track");
  const bulgeCanvas = $("#works-bulge");
  const grainCanvas = $("#works-grain");
  const filmLink = $("#film-link");
  const filmTitle = $("#film-title");
  const filmSub = $("#film-sub");
  const ambA = $("#works-amb-a");
  const ambB = $("#works-amb-b");
  const works = DATA.works;
  const wCount = works.length;

  // 3× 无缝循环渲染
  const copies = 3;
  const trackHTML = [];
  for (let c = 0; c < copies; c++) {
    for (let i = 0; i < wCount; i++) {
      const w = works[i];
      trackHTML.push(
        `<a class="film-card" href="${w.href}" target="_blank" rel="noopener" data-work="${i}" tabindex="${c === 1 ? 0 : -1}">` +
          `<img src="${w.img}" alt="${w.title}" draggable="false">` +
        `</a>`
      );
    }
  }
  filmTrack.innerHTML = trackHTML.join("");

  let fActiveIdx = -1, ambToggle = false;
  function setFilmCaption(idx) {
    if (idx === fActiveIdx) return;
    const first = fActiveIdx === -1;
    fActiveIdx = idx;
    const w = works[idx];
    filmTitle.textContent = w.title;
    filmSub.textContent = w.sub;
    filmLink.href = w.href;

    // 交叉淡入环境色彩弥散层
    ambToggle = !ambToggle;
    const nextAmb = ambToggle ? ambA : ambB;
    const prevAmb = ambToggle ? ambB : ambA;
    nextAmb.src = w.img;
    nextAmb.classList.add("is-on");
    prevAmb.classList.remove("is-on");

    if (!first && !reduce) {
      gsap.fromTo([filmTitle, filmSub], { y: 10, opacity: 0.15 }, { y: 0, opacity: 1, duration: 0.38, stagger: 0.04, ease: "power3.out", overwrite: true });
    }
  }
  ambA.src = works[0].img;
  ambA.classList.add("is-on");
  setFilmCaption(0);

  // 轻柔的 ScrollTrigger 退场层次（仅在 3D 展台模式下启用）
  if (!reduce) {
    gsap.to(gearStage, {
      scale: 0.96,
      opacity: 0.78,
      ease: "none",
      scrollTrigger: {
        trigger: "#gear",
        start: "bottom 92%",
        end: "bottom 20%",
        scrub: true,
        onLeaveBack: () => { if (!isGrid) gsap.set(gearStage, { scale: 1, opacity: 1 }); }
      }
    });
    gsap.fromTo(
      filmStage,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: "#works", start: "top 84%", once: true }
      }
    );
  }

  // 电影胶片杂色（参照 davidguba.com/js/grain.js）
  let worksVisible = false;
  if (grainCanvas && !reduce) {
    const gCtx = grainCanvas.getContext("2d");
    const TILE = 512;
    function makeNoiseTile() {
      const c = document.createElement("canvas");
      c.width = TILE;
      c.height = TILE;
      const ctx = c.getContext("2d");
      const id = ctx.createImageData(TILE, TILE);
      const u32 = new Uint32Array(id.data.buffer);
      for (let i = 0; i < u32.length; i++) {
        const v = (Math.random() * 256) | 0;
        u32[i] = (255 << 24) | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(id, 0, 0);
      return c;
    }
    const patterns = [gCtx.createPattern(makeNoiseTile(), "repeat")];
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 16));
    for (let k = 1; k < 3; k++) idle(() => patterns.push(gCtx.createPattern(makeNoiseTile(), "repeat")));
    function drawGrain() {
      const ox = -Math.floor(Math.random() * TILE);
      const oy = -Math.floor(Math.random() * TILE);
      gCtx.globalCompositeOperation = "copy";
      gCtx.fillStyle = patterns[(Math.random() * patterns.length) | 0];
      gCtx.setTransform(1, 0, 0, 1, ox, oy);
      gCtx.fillRect(-ox, -oy, grainCanvas.width, grainCanvas.height);
    }
    function resizeGrain() {
      grainCanvas.width = Math.ceil(innerWidth / 1.5);
      grainCanvas.height = Math.ceil((grainCanvas.offsetHeight || innerHeight) / 1.5);
      drawGrain();
    }
    resizeGrain();
    addEventListener("resize", resizeGrain);
    let gAcc = 0;
    gsap.ticker.add((_, dms) => {
      if (!worksVisible || document.hidden) return;
      gAcc += Math.min(0.05, dms / 1000);
      if (gAcc >= 1 / 24) { gAcc = 0; drawGrain(); }
    });
  }

  // WebGL2 径向凸镜放大 + RGB 色散 + 光学高光（参照 davidguba.com/js/scroll_bulge.js）
  const tileEls = $$(".film-card", filmTrack);
  let stripGap = 2;
  let tileW = 320, tileH = 200, tileStep = 322, loopW = wCount * 322, viewW = innerWidth, viewH = 420;
  let stripX = 0, prevStripX = 0, stripGlide = null, fDragMoved = false, fDragging = false;
  let bulgeEngine = null;

  function createBulgeEngine() {
    if (!bulgeCanvas || reduce) return null;
    const gl = bulgeCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false });
    if (!gl) return null;

    const VS = `#version 300 es
in vec2 aCorner;
uniform vec4 uRect;
uniform vec2 uView;
uniform float uUnit;
uniform float uStrength;
out vec2 vUv;
out vec2 vScreen;
out float vBulge;
void main() {
  vUv = aCorner;
  vec2 p = uRect.xy + aCorner * uRect.zw - uView * 0.5;
  float falloff = max(0.0, 1.0 - length(p) / uUnit / 2.0);
  float z = pow(sin(falloff * 1.5707963), 1.5) * uStrength;
  float w = 1.0 - z / 5.0;
  vec2 ndc = vec2(p.x / (uView.x * 0.5), -p.y / (uView.y * 0.5));
  gl_Position = vec4(ndc, (0.5 - z * 0.15) * w, w);
  vScreen = ndc / w;
  vBulge = falloff;
}`;
    const FS = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform float uReady;
uniform float uSplit;
uniform float uSplitWay;
uniform vec2 uUvScale;
uniform vec2 uUvOffset;
uniform vec2 uLight;
uniform float uLightOn;
in vec2 vUv;
in vec2 vScreen;
in float vBulge;
out vec4 outColor;
void main() {
  vec2 uvBase = vUv * uUvScale + uUvOffset;
  float amt = 0.042 * uSplit;
  float dir = sign(uSplitWay);
  float r = texture(uImage, clamp(uvBase + vec2( amt * 0.52 * dir, 0.0), 0.001, 0.999)).r;
  float g = texture(uImage, clamp(uvBase + vec2( amt * 0.24 * dir, 0.0), 0.001, 0.999)).g;
  float b = texture(uImage, clamp(uvBase + vec2(-amt * 0.36 * dir, 0.0), 0.001, 0.999)).b;
  vec3 col = vec3(r, g, b);
  float lensGlow = pow(vBulge, 2.2) * 0.10;
  float ptrDist = length(vScreen - uLight);
  float sheen = smoothstep(0.62, 0.0, ptrDist) * (0.14 * uLightOn + 0.05) * (0.35 + 0.65 * vBulge);
  float rimSheen = smoothstep(0.55, 0.95, vBulge) * (1.0 - smoothstep(0.95, 1.0, vBulge)) * 0.06;
  float focusDim = mix(0.68, 1.04, pow(vBulge, 0.85));
  col = col * focusDim + vec3(lensGlow + sheen + rimSheen);
  float edge = step(0.004, vUv.x) * step(vUv.x, 0.996) * step(0.006, vUv.y) * step(vUv.y, 0.994);
  col = mix(col * 0.55, col, edge);
  outColor = vec4(mix(vec3(0.08), col, uReady), 1.0);
}`;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
      return sh;
    }
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aCorner");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const u = {};
    const numU = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < numU; i++) {
      const n = gl.getActiveUniform(prog, i).name;
      u[n] = gl.getUniformLocation(prog, n);
    }

    const GX = 32, GY = 16;
    const verts = [], indices = [];
    for (let y = 0; y <= GY; y++) {
      for (let x = 0; x <= GX; x++) verts.push(x / GX, y / GY);
    }
    for (let y = 0; y < GY; y++) {
      for (let x = 0; x < GX; x++) {
        const a = y * (GX + 1) + x;
        indices.push(a, a + GX + 1, a + 1, a + 1, a + GX + 1, a + GX + 2);
      }
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const idxCount = indices.length;

    const texMap = new Map();
    function getTex(workIdx, imgEl) {
      let rec = texMap.get(workIdx);
      if (!rec) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        rec = { tex, ready: false, ratio: 16 / 10 };
        texMap.set(workIdx, rec);
      }
      if (!rec.ready && imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        gl.bindTexture(gl.TEXTURE_2D, rec.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgEl);
        gl.generateMipmap(gl.TEXTURE_2D);
        rec.ratio = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight);
        rec.ready = true;
      }
      return rec;
    }

    let dirty = true;
    const splitState = { s: 0, way: 1 };
    const lightState = { x: 0, y: 0, on: 0 };
    const lightX = gsap.quickTo(lightState, "x", { duration: 0.45, ease: "power3.out", onUpdate: () => { dirty = true; } });
    const lightY = gsap.quickTo(lightState, "y", { duration: 0.45, ease: "power3.out", onUpdate: () => { dirty = true; } });
    const lightOn = gsap.quickTo(lightState, "on", { duration: 0.45, ease: "power2.out", onUpdate: () => { dirty = true; } });
    let boost = 0, curStrength = 0.92;

    if (finePointer) {
      filmStage.addEventListener("pointermove", (e) => {
        const r = filmStage.getBoundingClientRect();
        lightX(((e.clientX - r.left) / r.width) * 2 - 1);
        lightY(-(((e.clientY - r.top) / r.height) * 2 - 1));
        lightOn(1);
      });
      filmStage.addEventListener("pointerleave", () => { lightOn(0); });
    }

    function resize() {
      viewW = filmStage.clientWidth || innerWidth;
      viewH = filmStage.clientHeight || 420;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      bulgeCanvas.width = Math.max(1, Math.round(viewW * dpr));
      bulgeCanvas.height = Math.max(1, Math.round(viewH * dpr));
      dirty = true;
    }
    resize();

    function draw(xOff, unit, strength) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, bulgeCanvas.width, bulgeCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform2f(u.uView, viewW, viewH);
      gl.uniform1f(u.uUnit, unit);
      gl.uniform1f(u.uStrength, strength);
      gl.uniform1f(u.uSplit, splitState.s);
      gl.uniform1f(u.uSplitWay, splitState.way);
      gl.uniform2f(u.uLight, lightState.x, lightState.y);
      gl.uniform1f(u.uLightOn, lightState.on);
      gl.uniform1i(u.uImage, 0);
      gl.activeTexture(gl.TEXTURE0);

      const tileY = (viewH - tileH) * 0.5;
      const tileRatio = tileW / Math.max(1, tileH);
      const margin = viewW * 0.5 + 80;
      for (let i = 0; i < tileEls.length; i++) {
        const tx = i * tileStep + xOff;
        if (tx + tileW < -margin || tx > viewW + margin) continue;
        const wIdx = i % wCount;
        const img = tileEls[i].querySelector("img");
        const rec = getTex(wIdx, img);
        let sx = 1, sy = 1, ox = 0, oy = 0;
        if (rec.ratio > tileRatio) { sx = tileRatio / rec.ratio; ox = (1 - sx) * 0.5; }
        else { sy = rec.ratio / tileRatio; oy = (1 - sy) * 0.5; }
        gl.bindTexture(gl.TEXTURE_2D, rec.tex);
        gl.uniform1f(u.uReady, rec.ready ? 1 : 0);
        gl.uniform2f(u.uUvScale, sx, sy);
        gl.uniform2f(u.uUvOffset, ox, oy);
        gl.uniform4f(u.uRect, tx, tileY, tileW, tileH);
        gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    filmTrack.addEventListener("load", () => { dirty = true; }, true);
    bulgeCanvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      filmStage.classList.remove("has-bulge");
    });

    filmStage.classList.add("has-bulge");

    return {
      resize,
      markDirty() { dirty = true; },
      tick(dt, velPx) {
        const speed = Math.abs(velPx);
        const baseBulge = innerWidth < 700 ? 0.78 : 0.92;
        const unit = Math.min(Math.max(tileW * 0.85, 160), viewW * 0.24);
        if (speed > 20) {
          boost = Math.max(boost, Math.min(1, speed / 1500));
          const sAmt = Math.min(1, speed / 1100);
          if (sAmt > splitState.s) {
            splitState.s = sAmt;
            splitState.way = velPx > 0 ? 1 : -1;
            gsap.to(splitState, { s: 0, duration: 0.75, ease: "sine.inOut", overwrite: true, onUpdate: () => { dirty = true; } });
          }
        }
        boost *= Math.exp(-dt * 4.5);
        if (boost < 0.002) boost = 0;
        const targetS = baseBulge + (2.35 - baseBulge) * boost;
        if (Math.abs(targetS - curStrength) > 0.002) {
          curStrength += (targetS - curStrength) * (1 - Math.exp(-dt * 9));
          dirty = true;
        }
        if (dirty || speed > 0.5 || splitState.s > 0.002) {
          dirty = false;
          draw(stripX, unit, curStrength);
        }
      },
      hitTest(clientX) {
        const r = filmStage.getBoundingClientRect();
        const x = clientX - r.left;
        let best = -1, bestDist = Infinity;
        for (let i = 0; i < tileEls.length; i++) {
          const cx = i * tileStep + stripX + tileW * 0.5;
          const d = Math.abs(x - cx);
          if (d < bestDist) { bestDist = d; best = i; }
        }
        return best;
      }
    };
  }

  function wrapStripX(x) {
    // 始终保持位于中间副本（第 1 组）附近，实现无缝无限循环
    const min = -loopW * 1.5 + viewW * 0.5;
    const max = -loopW * 0.5 + viewW * 0.5;
    while (x < min) x += loopW;
    while (x > max) x -= loopW;
    return x;
  }

  function centerTileX(tileIndex) {
    return viewW * 0.5 - tileW * 0.5 - tileIndex * tileStep;
  }

  function measureFilm() {
    const sample = tileEls[0];
    viewW = filmStage.clientWidth || innerWidth;
    viewH = filmStage.clientHeight || 420;
    tileW = sample ? sample.offsetWidth : Math.min(336, Math.max(250, innerWidth * 0.22));
    tileH = sample ? sample.offsetHeight : Math.round(tileW * 10 / 16);
    tileStep = tileW + stripGap;
    loopW = wCount * tileStep;
    const active = fActiveIdx < 0 ? 0 : fActiveIdx;
    stripX = prevStripX = centerTileX(wCount + active);
    filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
    if (bulgeEngine) { bulgeEngine.resize(); bulgeEngine.markDirty(); }
  }

  bulgeEngine = createBulgeEngine();
  measureFilm();
  addEventListener("resize", measureFilm);

  function updateActiveFromStrip() {
    const centerInTrack = viewW * 0.5 - stripX - tileW * 0.5;
    const rawIdx = Math.round(centerInTrack / tileStep);
    const idx = mod(rawIdx, wCount);
    setFilmCaption(idx);
    return rawIdx;
  }

  function glideStripToTile(tileIdx) {
    if (stripGlide) stripGlide.kill();
    const target = centerTileX(tileIdx);
    const p = { x: stripX };
    stripGlide = gsap.to(p, {
      x: target,
      duration: reduce ? 0 : 0.72,
      ease: "power3.out",
      onUpdate: () => {
        stripX = p.x;
        filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
        updateActiveFromStrip();
        if (bulgeEngine) bulgeEngine.markDirty();
      },
      onComplete: () => {
        stripX = wrapStripX(target);
        prevStripX = stripX;
        filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
        stripGlide = null;
        if (bulgeEngine) bulgeEngine.markDirty();
      }
    });
  }

  ScrollTrigger.create({
    trigger: "#works",
    start: "top bottom",
    end: "bottom top",
    onToggle: (self) => {
      worksVisible = self.isActive;
      if (worksVisible && bulgeEngine) bulgeEngine.markDirty();
    }
  });

  gsap.ticker.add((_, dms) => {
    if (!worksVisible && !fDragging) return;
    const dt = Math.min(0.05, dms / 1000);
    const velPx = dt > 0 ? (stripX - prevStripX) / dt : 0;
    prevStripX = stripX;
    if (bulgeEngine) bulgeEngine.tick(dt, velPx);
  });

  const filmProxy = document.createElement("div");
  let fStartX = 0;
  Draggable.create(filmProxy, {
    type: "x",
    trigger: filmStage,
    minimumMovement: 4,
    inertia: true,
    dragResistance: 0.06,
    onPress() {
      if (stripGlide) { stripGlide.kill(); stripGlide = null; }
      fStartX = stripX;
      fDragging = true;
      fDragMoved = false;
      gsap.set(filmProxy, { x: 0 });
      filmStage.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) fDragMoved = true;
      stripX = wrapStripX(fStartX + this.x);
      filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
      updateActiveFromStrip();
      if (bulgeEngine) bulgeEngine.markDirty();
    },
    onThrowUpdate() {
      stripX = wrapStripX(fStartX + this.x);
      filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
      updateActiveFromStrip();
      if (bulgeEngine) bulgeEngine.markDirty();
    },
    onThrowComplete() {
      fDragging = false;
      filmStage.classList.remove("is-dragging");
      gsap.set(filmProxy, { x: 0 });
      glideStripToTile(updateActiveFromStrip());
    },
    onRelease() {
      if (!this.isThrowing) {
        fDragging = false;
        filmStage.classList.remove("is-dragging");
        glideStripToTile(updateActiveFromStrip());
      }
    }
  });

  Observer.create({
    target: filmStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        if (stripGlide) { stripGlide.kill(); stripGlide = null; }
        stripX = wrapStripX(stripX - self.deltaX * 1.15);
        filmTrack.style.transform = `translate3d(${stripX.toFixed(1)}px,0,0)`;
        updateActiveFromStrip();
        if (bulgeEngine) bulgeEngine.markDirty();
        clearTimeout(filmStage._t);
        filmStage._t = setTimeout(() => { glideStripToTile(updateActiveFromStrip()); }, 140);
      }
    }
  });

  filmStage.addEventListener("click", (e) => {
    if (fDragMoved) { e.preventDefault(); return; }
    let clickedTile = -1;
    if (bulgeEngine) clickedTile = bulgeEngine.hitTest(e.clientX);
    else {
      const card = e.target.closest(".film-card");
      if (card) clickedTile = tileEls.indexOf(card);
    }
    if (clickedTile < 0) return;
    const centerRaw = Math.round((viewW * 0.5 - stripX - tileW * 0.5) / tileStep);
    if (clickedTile !== centerRaw) {
      e.preventDefault();
      glideStripToTile(clickedTile);
    } else if (bulgeEngine) {
      const w = works[mod(clickedTile, wCount)];
      if (w?.href) window.open(w.href, "_blank", "noopener");
    }
  });

  // === 5. 调色：无图、无色块 · 长虹玻璃光学棱镜 + GSAP MorphSVG/DrawSVG 实时曲线 + 纯单色列表 ===
  const lutStage = $("#lut-prism-stage");
  const lutAuraField = $("#lut-aura-field");
  const lutBlobs = [
    $(".lut-blob.b1", lutStage),
    $(".lut-blob.b2", lutStage),
    $(".lut-blob.b3", lutStage)
  ];
  const lutLens = $("#lut-lens");
  const curveMain = $("#curve-main");
  const curveSub = $("#curve-sub");
  const curveGlow = $("#curve-glow");
  const ptBlack = $("#pt-black");
  const ptWhite = $("#pt-white");
  const lutPrismName = $("#lut-prism-name");
  const lutList = $("#lut-list");

  function hexToRGB(hex) {
    const clean = hex.replace("#", "");
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  const blobRGB = DATA.luts[0].mesh.map(hexToRGB);
  lutBlobs.forEach((el, i) => {
    if (!el) return;
    const c = blobRGB[i];
    el.style.setProperty("--c", `rgb(${c.r},${c.g},${c.b})`);
  });

  // 有机流体光斑缓动（离开视口自动暂停）
  const blobTweens = [];
  if (!reduce) {
    const drifts = [
      { x: 34, y: 26, scale: 1.08, duration: 7.4 },
      { x: -30, y: 34, scale: 1.12, duration: 8.6 },
      { x: 26, y: -28, scale: 1.06, duration: 9.2 }
    ];
    lutBlobs.forEach((el, i) => {
      if (!el) return;
      const d = drifts[i];
      const tw = gsap.to(el, {
        x: d.x,
        y: d.y,
        scale: d.scale,
        duration: d.duration,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        paused: true
      });
      blobTweens.push(tw);
    });
    ScrollTrigger.create({
      trigger: "#luts",
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => blobTweens.forEach((tw) => (self.isActive ? tw.play() : tw.pause()))
    });

    // DrawSVG 曲线入场描边
    gsap.fromTo(
      [curveMain, curveSub, curveGlow],
      { drawSVG: "0%" },
      {
        drawSVG: "100%",
        duration: 1.05,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: { trigger: "#luts", start: "top 78%", once: true }
      }
    );
  }

  // 指针光学透镜与光场微视差
  if (!reduce && finePointer && lutStage && lutLens && lutAuraField) {
    const lensX = gsap.quickTo(lutLens, "x", { duration: 0.45, ease: "power3.out" });
    const lensY = gsap.quickTo(lutLens, "y", { duration: 0.45, ease: "power3.out" });
    const fieldX = gsap.quickTo(lutAuraField, "x", { duration: 0.9, ease: "power3.out" });
    const fieldY = gsap.quickTo(lutAuraField, "y", { duration: 0.9, ease: "power3.out" });
    lutStage.addEventListener("pointermove", (e) => {
      const r = lutStage.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      lensX(px);
      lensY(py);
      fieldX((px / r.width - 0.5) * 32);
      fieldY((py / r.height - 0.5) * 24);
    });
    lutStage.addEventListener("pointerleave", () => {
      fieldX(0);
      fieldY(0);
    });
  }

  function applyLut(lut, instant = false) {
    const dur = instant || reduce ? 0 : 0.72;
    const prevName = lutPrismName.textContent;
    lutPrismName.textContent = lut.name;
    if (!instant && !reduce && prevName !== lut.name) {
      gsap.fromTo(lutPrismName, { y: 6, opacity: 0.25 }, { y: 0, opacity: 1, duration: 0.35, ease: "power3.out", overwrite: true });
    }
    $$(".lut-card", lutList).forEach((el) => el.classList.toggle("is-active", el.dataset.id === lut.id));

    // 平滑插值三团流体光斑 RGB
    lutBlobs.forEach((el, i) => {
      if (!el) return;
      const target = hexToRGB(lut.mesh[i]);
      const cur = blobRGB[i];
      if (instant || reduce) {
        cur.r = target.r; cur.g = target.g; cur.b = target.b;
        el.style.setProperty("--c", `rgb(${cur.r},${cur.g},${cur.b})`);
      } else {
        gsap.to(cur, {
          r: target.r,
          g: target.g,
          b: target.b,
          duration: 0.75,
          ease: "power2.out",
          overwrite: true,
          onUpdate: () => {
            el.style.setProperty("--c", `rgb(${Math.round(cur.r)},${Math.round(cur.g)},${Math.round(cur.b)})`);
          }
        });
      }
    });

    // GSAP MorphSVGPlugin 实时形变色调曲线
    if (instant || reduce) {
      curveMain.setAttribute("d", lut.curve);
      curveGlow.setAttribute("d", lut.curve);
      curveGlow.style.stroke = lut.mesh[2];
      curveSub.setAttribute("d", lut.subCurve);
      curveSub.style.stroke = lut.mesh[1];
      ptBlack.setAttribute("cx", lut.pts[0][0]);
      ptBlack.setAttribute("cy", lut.pts[0][1]);
      ptWhite.setAttribute("cx", lut.pts[1][0]);
      ptWhite.setAttribute("cy", lut.pts[1][1]);
    } else {
      gsap.to(curveMain, { morphSVG: lut.curve, duration: dur, ease: "power3.inOut", overwrite: "auto" });
      gsap.to(curveGlow, { morphSVG: lut.curve, stroke: lut.mesh[2], duration: dur, ease: "power3.inOut", overwrite: "auto" });
      gsap.to(curveSub, { morphSVG: lut.subCurve, stroke: lut.mesh[1], duration: dur + 0.06, ease: "power3.inOut", overwrite: "auto" });
      gsap.to(ptBlack, { attr: { cx: lut.pts[0][0], cy: lut.pts[0][1] }, duration: dur, ease: "power3.inOut", overwrite: true });
      gsap.to(ptWhite, { attr: { cx: lut.pts[1][0], cy: lut.pts[1][1] }, duration: dur, ease: "power3.inOut", overwrite: true });
    }
  }

  lutList.innerHTML = DATA.luts
    .map(
      (l, i) => `
      <div class="lut-card${i === 0 ? " is-active" : ""}" data-id="${l.id}" role="listitem">
        <a class="lut-cube-tag" href="${l.href}" aria-label="${l.name} .cube">cube<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></a>
        <div class="lut-card-head">
          <span class="lut-dot" aria-hidden="true"></span>
          <span class="lut-card-name">${l.name}</span>
        </div>
      </div>`
    )
    .join("");

  lutList.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (a && a.getAttribute("href") === "#") { e.preventDefault(); e.stopPropagation(); return; }
    const card = e.target.closest(".lut-card");
    if (!card) return;
    const lut = DATA.luts.find((x) => x.id === card.dataset.id);
    if (lut) applyLut(lut);
  });
  if (finePointer) {
    lutList.addEventListener("pointerenter", (e) => {
      const card = e.target.closest(".lut-card");
      if (!card) return;
      const lut = DATA.luts.find((x) => x.id === card.dataset.id);
      if (lut) applyLut(lut);
    }, true);
  }

  applyLut(DATA.luts[0], true);
})();
