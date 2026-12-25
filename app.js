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
    if (!cachedLutLensHref) cachedLutLensHref = makeCircleDisplacementMap(164, 0.28, 0.72, 0.92);
    const pillW = innerWidth < 700 ? 204 : 228;
    const pillH = innerWidth < 700 ? 38 : 42;
    cachedPillHref = makePillDisplacementMap(pillW, pillH);
    defs.innerHTML =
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
    const showroomEl = $("#gear");
    const stageEl = $("#gear-stage");
    let w = 0, h = 0, dpr = 1, t = 0;
    let stageCX = 0, stageCY = 0;
    let ax = 0.5, ay = 0.5, tx = 0.5, ty = 0.5;
    let visible = true;

    ScrollTrigger.create({
      trigger: "#gear",
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => {
        visible = self.isActive;
        if (showroomEl) showroomEl.classList.toggle("is-offscreen", !self.isActive);
      }
    });

    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 1.35);
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (stageEl && showroomEl) {
        const sr = stageEl.getBoundingClientRect();
        const gr = showroomEl.getBoundingClientRect();
        stageCX = sr.left - gr.left + sr.width * 0.5;
        stageCY = sr.top - gr.top + sr.height * 0.5;
      } else {
        stageCX = w * 0.5;
        stageCY = h * 0.48;
      }
    }
    resize();
    requestAnimationFrame(resize);
    addEventListener("resize", resize);
    if (finePointer) {
      addEventListener("pointermove", (e) => {
        tx = e.clientX / innerWidth;
        ty = e.clientY / innerHeight;
      }, { passive: true });
      addEventListener("pointerleave", () => {
        tx = 0.5;
        ty = 0.5;
      });
    }

    gsap.ticker.add((_, deltaMS) => {
      if (!visible || document.hidden) return;
      const dt = Math.min(0.05, deltaMS / 1000);
      t += dt;
      ax += (tx - ax) * 0.045;
      ay += (ty - ay) * 0.045;
      spinEnergy *= Math.exp(-dt * 4);
      for (let i = 0; i < 3; i++) curRGB[i] += (targetRGB[i] - curRGB[i]) * 0.06;
      const [r, g, b] = curRGB.map(Math.round);
      const dark = isDark();
      const isMob = w < 700;
      const cx = stageCX + (finePointer && !isMob ? (ax - 0.5) * w * 0.015 : 0);
      const cy = stageCY + (finePointer && !isMob ? (ay - 0.5) * h * 0.012 : 0);
      const baseRad = isMob ? Math.min(w * 0.46, h * 0.255) : Math.min(w, h) * 0.345;
      const rad = baseRad * (1 + 0.012 * Math.sin(t * 0.9) + Math.min(0.05, spinEnergy * 0.04));

      ctx.clearRect(0, 0, w, h);

      // 大气光晕
      const wash = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad * 2.1);
      wash.addColorStop(0, `rgba(${r},${g},${b},${dark ? 0.16 : 0.11})`);
      wash.addColorStop(0.55, `rgba(${r},${g},${b},${dark ? 0.05 : 0.035})`);
      wash.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);

      // 三段呼吸光弧（最初的非完整流光圆环）
      ctx.save();
      const baseAngle = t * 0.32;
      for (let k = 0; k < 3; k++) {
        const a = baseAngle + k * (Math.PI * 2 / 3);
        const arcG = ctx.createLinearGradient(
          cx + Math.cos(a - 0.9) * rad, cy + Math.sin(a - 0.9) * rad,
          cx + Math.cos(a + 0.9) * rad, cy + Math.sin(a + 0.9) * rad
        );
        arcG.addColorStop(0, `rgba(${r},${g},${b},0)`);
        arcG.addColorStop(0.5, `rgba(${r},${g},${b},${dark ? 0.42 + spinEnergy * 0.2 : 0.32})`);
        arcG.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.strokeStyle = arcG;
        ctx.lineWidth = k === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad * (1 + k * 0.08), a - 0.95, a + 0.95);
        ctx.stroke();
      }
      ctx.restore();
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
    gStepX = innerWidth < 700 ? Math.max(225, innerWidth * 0.62) : Math.min(440, innerWidth * 0.305);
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
      const focus = Math.exp(-(absD * absD) * 1.55);
      const tx = d * gStepX;
      const tz = -absD * (innerWidth < 700 ? 155 : 230);
      let ry = -gsap.utils.clamp(-2, 2, d) * 24;
      let rx = 0;
      const isCenter = i === idx;
      if (isCenter && !reduce && finePointer && !gDragging) {
        ry += pointerNX * 20;
        rx += -pointerNY * 13;
      }
      const heroScale = innerWidth < 700 ? 1.05 : 1.08;
      const scale = 0.42 + (heroScale - 0.42) * focus;
      const op = gsap.utils.clamp(0, 1, 0.06 + 0.94 * Math.pow(focus, 0.82));
      const bright = 0.44 + 0.56 * focus;
      const useBlur = !reduce && finePointer && innerWidth >= 760;
      const blur = !useBlur || absD < 0.14 ? 0 : Math.min(4.8, (1 - focus) * 4.5);
      el.classList.toggle("is-active", isCenter);
      el.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), -50%, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(Math.round(focus * 100));
      el.style.filter = absD < 0.08
        ? "none"
        : (blur > 0.2 ? `brightness(${bright.toFixed(2)}) blur(${blur.toFixed(1)}px)` : `brightness(${bright.toFixed(2)})`);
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

  // === 4. 作品：水平光圈快门序列 + 环境色彩弥散 + GSAP Inertia 惯性拖拽 ===
  const filmStage = $("#film-stage");
  const filmTrack = $("#film-track");
  const filmLink = $("#film-link");
  const filmTitle = $("#film-title");
  const filmSub = $("#film-sub");
  const ambA = $("#works-amb-a");
  const ambB = $("#works-amb-b");
  const works = DATA.works;
  const wCount = works.length;

  filmTrack.innerHTML = works
    .map(
      (w, i) => `
      <a class="film-card" href="${w.href}" target="_blank" rel="noopener" data-idx="${i}">
        <img src="${w.img}" alt="${w.title}" draggable="false">
      </a>`
    )
    .join("");

  const filmCards = $$(".film-card", filmTrack);
  const filmImgs = filmCards.map((c) => c.querySelector("img"));
  let fPos = 0, fTarget = 0, fActiveIdx = -1, fDragMoved = false, fDragging = false;
  let fSkew = 0, fDirty = true, fGlideTween = null;
  let fCardW = 540, fStepDrag = 320, ambToggle = false;
  const fTilt = { rx: 0, ry: 0 };
  const fTiltRX = gsap.quickTo(fTilt, "rx", { duration: 0.55, ease: "power3.out", onUpdate: () => { fDirty = true; } });
  const fTiltRY = gsap.quickTo(fTilt, "ry", { duration: 0.55, ease: "power3.out", onUpdate: () => { fDirty = true; } });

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
    // 作品水平快门入场
    gsap.fromTo(
      filmStage,
      { opacity: 0, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 0.75,
        ease: "power3.out",
        scrollTrigger: { trigger: "#works", start: "top 82%", once: true }
      }
    );
  }

  if (!reduce && finePointer) {
    filmStage.addEventListener("pointermove", (e) => {
      if (fDragging) return;
      const r = filmStage.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      fTiltRY(nx * 9);
      fTiltRX(-ny * 7);
    });
    filmStage.addEventListener("pointerleave", () => {
      fTiltRX(0);
      fTiltRY(0);
    });
  }

  function measureFilm() {
    fCardW = filmCards[0]?.offsetWidth || Math.min(660, Math.max(300, innerWidth * 0.46));
    const sliceRatio = innerWidth < 700 ? 0.44 : 0.34;
    const gap = innerWidth < 700 ? 14 : 24;
    fStepDrag = fCardW * sliceRatio + gap + 90;
    fDirty = true;
  }
  measureFilm();
  addEventListener("resize", measureFilm);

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
    filmCards.forEach((c, i) => c.classList.toggle("is-active", i === idx));
  }
  ambA.src = works[0].img;
  ambA.classList.add("is-on");
  setFilmCaption(0);

  function glideFilmTo(target) {
    if (fGlideTween) fGlideTween.kill();
    const proxy = { v: fPos };
    fTarget = target;
    fGlideTween = gsap.to(proxy, {
      v: target,
      duration: reduce ? 0 : 0.72,
      ease: "power3.out",
      onUpdate: () => {
        fPos = proxy.v;
        fDirty = true;
      },
      onComplete: () => {
        fPos = target;
        fGlideTween = null;
        fDirty = true;
      }
    });
  }

  let fPrevPos = fPos;
  function renderFilmFrame() {
    const mobile = innerWidth < 700;
    const gap = mobile ? 14 : 24;
    const sliceVis = fCardW * (mobile ? 0.44 : 0.34);
    const firstStep = fCardW * 0.5 + gap + sliceVis * 0.5;
    const outerStep = sliceVis + gap;
    const half = wCount / 2;
    const activeIdx = mod(Math.round(fPos), wCount);
    const maxInsetX = mobile ? 28 : 33;

    for (let i = 0; i < wCount; i++) {
      const c = filmCards[i];
      const d = mod(i - fPos + half, wCount) - half;
      const absD = Math.abs(d);
      if (absD > 3.1) { c.style.visibility = "hidden"; continue; }
      c.style.visibility = "visible";

      const sgn = Math.sign(d);
      const tx = sgn * (Math.min(absD, 1) * firstStep + Math.max(0, absD - 1) * outerStep);
      const focus = Math.exp(-(absD * absD) * 2.15);
      const insetX = (1 - focus) * maxInsetX;
      const insetY = (1 - focus) * 9.5;
      const rad = 12 + 4 * focus;
      const sc = 0.82 + 0.18 * focus;
      const op = gsap.utils.clamp(0, 1, 0.36 + 0.64 * focus);

      c.style.clipPath = `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(2)}% ${insetX.toFixed(2)}% round ${rad.toFixed(1)}px)`;
      const isCenter = i === activeIdx && absD < 0.35;
      const tiltPart = isCenter && !reduce && finePointer && (Math.abs(fTilt.rx) > 0.02 || Math.abs(fTilt.ry) > 0.02)
        ? ` perspective(1200px) rotateY(${fTilt.ry.toFixed(2)}deg) rotateX(${fTilt.rx.toFixed(2)}deg)`
        : "";
      c.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), -50%, 0)${tiltPart} skewX(${fSkew.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      c.style.opacity = op.toFixed(3);
      c.style.zIndex = String(Math.round(focus * 100));

      const img = filmImgs[i];
      if (img) {
        if (!reduce) {
          img.style.transform = `translate3d(${(-gsap.utils.clamp(-2, 2, d) * 32).toFixed(1)}px, 0, 0) scale(1.12)`;
        }
        img.style.filter = absD < 0.08
          ? "none"
          : `saturate(${(0.28 + 0.72 * focus).toFixed(2)}) brightness(${(0.54 + 0.46 * focus).toFixed(2)})`;
      }
    }
    setFilmCaption(activeIdx);
  }

  gsap.ticker.add(() => {
    const vel = (fPos - fPrevPos) * 16;
    fPrevPos = fPos;
    const moved = Math.abs(vel) > 0.002;
    if (!moved && !fDirty && fSkew === 0) return;
    fDirty = false;

    if (!reduce) {
      if (Math.abs(vel) > 0.04) fSkew = gsap.utils.clamp(-4.5, 4.5, -vel * 4.5);
      else fSkew = Math.abs(fSkew) > 0.02 ? fSkew * 0.82 : 0;
    }
    renderFilmFrame();
  });

  renderFilmFrame();

  const filmProxy = document.createElement("div");
  let fStartPos = 0;
  Draggable.create(filmProxy, {
    type: "x",
    trigger: filmStage,
    minimumMovement: 4,
    inertia: true,
    dragResistance: 0.08,
    snap: (v) => Math.round(v / fStepDrag) * fStepDrag,
    onPress() {
      if (fGlideTween) { fGlideTween.kill(); fGlideTween = null; }
      fStartPos = fPos;
      fDragging = true;
      fDragMoved = false;
      fTiltRX(0); fTiltRY(0);
      gsap.set(filmProxy, { x: 0 });
      filmStage.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) fDragMoved = true;
      fPos = fTarget = fStartPos - this.x / fStepDrag;
      fDirty = true;
    },
    onThrowUpdate() {
      fPos = fTarget = fStartPos - this.x / fStepDrag;
      fDirty = true;
    },
    onDragEnd() {
      fDragging = false;
      filmStage.classList.remove("is-dragging");
    },
    onThrowComplete() {
      fDragging = false;
      filmStage.classList.remove("is-dragging");
      fPos = fTarget = Math.round(fPos);
      gsap.set(filmProxy, { x: 0 });
      fDirty = true;
    },
    onRelease() {
      if (!this.isThrowing) {
        fDragging = false;
        filmStage.classList.remove("is-dragging");
        glideFilmTo(Math.round(fPos));
      }
    }
  });

  Observer.create({
    target: filmStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        if (fGlideTween) { fGlideTween.kill(); fGlideTween = null; }
        fPos = fTarget = fPos + self.deltaX / (fStepDrag * 0.85);
        fDirty = true;
        clearTimeout(filmStage._t);
        filmStage._t = setTimeout(() => { glideFilmTo(Math.round(fPos)); }, 130);
      }
    }
  });

  filmCards.forEach((el, i) => {
    el.addEventListener("click", (e) => {
      if (fDragMoved) { e.preventDefault(); return; }
      const half = wCount / 2;
      const d = mod(i - fPos + half, wCount) - half;
      if (Math.abs(d) > 0.35) {
        e.preventDefault();
        glideFilmTo(Math.round(fPos + d));
      }
    });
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

  // === 6. 滑至底部继续上滑返回 YUYE 首页 + Canvas 流云与色桥转场 ===
  const veil = $("#page-veil");
  const veilCanvas = $("#veil-canvas");
  const veilCtx = veilCanvas ? veilCanvas.getContext("2d") : null;
  const mainEl = $("main");
  const backHome = $("#back-home");
  const homeCue = $("#home-cue");
  const lutsSection = $("#luts");
  const HOME_BASE = "https://kangjs.cc/";
  let leavingHome = false;
  let veilRAF = 0;

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smoothstep = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
  const easeOutCubic = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const easeInOutCubic = (v) => {
    const t = clamp01(v);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const mixRGB = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];

  function bridgeColor(src, dst, t) {
    const u = smoothstep(t);
    const srcDark = (src[0] + src[1] + src[2]) < 360;
    const dstDark = (dst[0] + dst[1] + dst[2]) < 360;
    if (srcDark && !dstDark) {
      // 黑转白：经过冷暮蓝 → 浅雾蓝
      if (u < 0.36) return mixRGB(src, [22, 36, 58], u / 0.36);
      if (u < 0.72) return mixRGB([22, 36, 58], [205, 224, 245], (u - 0.36) / 0.36);
      return mixRGB([205, 224, 245], dst, (u - 0.72) / 0.28);
    }
    if (!srcDark && dstDark) {
      // 白转黑：经过浅雾蓝 → 深暮蓝
      if (u < 0.32) return mixRGB(src, [205, 224, 245], u / 0.32);
      if (u < 0.70) return mixRGB([205, 224, 245], [27, 41, 61], (u - 0.32) / 0.38);
      return mixRGB([27, 41, 61], dst, (u - 0.70) / 0.30);
    }
    if (srcDark && dstDark) {
      // 黑转黑：经过深海暗蓝微光过渡
      if (u < 0.5) return mixRGB(src, [13, 19, 29], u / 0.5);
      return mixRGB([13, 19, 29], dst, (u - 0.5) / 0.5);
    }
    return mixRGB(src, dst, u);
  }

  function sizeVeil() {
    if (!veilCanvas || !veilCtx) return { w: 0, h: 0 };
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = innerWidth;
    const h = innerHeight;
    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (veilCanvas.width !== tw || veilCanvas.height !== th) {
      veilCanvas.width = tw;
      veilCanvas.height = th;
    }
    veilCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function clearVeil() {
    if (veilRAF) { cancelAnimationFrame(veilRAF); veilRAF = 0; }
    if (veilCtx && veilCanvas) {
      veilCtx.setTransform(1, 0, 0, 1, 0, 0);
      veilCtx.clearRect(0, 0, veilCanvas.width, veilCanvas.height);
    }
  }

  function drawBottomLine(ctx, w, y, halfW, alpha, ripple, phase, lightTone) {
    if (alpha <= 0.005 || halfW <= 2) return;
    const cx = w * 0.5;
    const segs = 32;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const grad = ctx.createLinearGradient(cx - halfW, y, cx + halfW, y);
    if (lightTone > 0.5) {
      grad.addColorStop(0, `rgba(56,152,255,0)`);
      grad.addColorStop(0.24, `rgba(46,163,214,${(alpha * 0.72).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(17,74,148,${(alpha * 0.92).toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(56,152,255,${(alpha * 0.72).toFixed(3)})`);
      grad.addColorStop(1, `rgba(56,152,255,0)`);
    } else {
      grad.addColorStop(0, `rgba(56,189,248,0)`);
      grad.addColorStop(0.22, `rgba(56,189,248,${(alpha * 0.78).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(244,250,255,${(alpha * 0.98).toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(59,130,246,${(alpha * 0.82).toFixed(3)})`);
      grad.addColorStop(1, `rgba(59,130,246,0)`);
    }

    const trace = () => {
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = cx - halfW + t * halfW * 2;
        const env = Math.sin(t * Math.PI);
        const dy = ripple > 0.001
          ? Math.sin(t * Math.PI * 2.6 - phase * 4.2) * ripple * env
          : 0;
        if (i === 0) ctx.moveTo(x, y + dy);
        else ctx.lineTo(x, y + dy);
      }
    };

    // 柔光外晕
    trace();
    ctx.strokeStyle = grad;
    ctx.lineWidth = lightTone > 0.5 ? 7 : 9;
    ctx.globalAlpha = 0.24;
    ctx.stroke();

    // 主丝线
    trace();
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawFlowCloud(ctx, w, h, cx, cy, scale, alpha, phase, lightTone) {
    if (alpha <= 0.004) return;
    const base = Math.min(w, h) * (w < 700 ? 0.26 : 0.19) * scale;
    const isLight = lightTone > 0.5;
    ctx.save();
    ctx.translate(cx, cy);

    // 5 团柔和漂移的体积雾云
    const puffs = [
      { ox: -0.52, oy: 0.05, rx: 0.92, ry: 0.44, sp: 0.85, ph: 0.2, c: isLight ? [125, 198, 250] : [56, 189, 248], a: isLight ? 0.26 : 0.22 },
      { ox: 0.48, oy: -0.06, rx: 0.88, ry: 0.42, sp: 0.72, ph: 1.7, c: isLight ? [146, 184, 248] : [59, 130, 246], a: isLight ? 0.24 : 0.20 },
      { ox: -0.10, oy: -0.14, rx: 0.78, ry: 0.40, sp: 0.95, ph: 3.1, c: isLight ? [186, 224, 255] : [165, 180, 252], a: isLight ? 0.26 : 0.16 },
      { ox: 0.16, oy: 0.14, rx: 0.82, ry: 0.36, sp: 0.68, ph: 4.3, c: isLight ? [255, 255, 255] : [224, 242, 254], a: isLight ? 0.42 : 0.18 },
      { ox: 0.0, oy: 0.0, rx: 0.62, ry: 0.32, sp: 1.1, ph: 2.4, c: isLight ? [255, 255, 255] : [248, 252, 255], a: isLight ? 0.50 : 0.24 }
    ];
    for (const p of puffs) {
      const px = (p.ox + Math.sin(phase * p.sp + p.ph) * 0.14) * base;
      const py = (p.oy + Math.cos(phase * p.sp * 0.8 + p.ph) * 0.08) * base;
      const rx = p.rx * base;
      const ry = p.ry * base;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(rx, ry);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${(alpha * p.a).toFixed(3)})`);
      rg.addColorStop(0.55, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${(alpha * p.a * 0.42).toFixed(3)})`);
      rg.addColorStop(1, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    // 3 道流动的丝绸流云曲线
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const ribbons = [
      { span: 1.18, amp: 0.15, freq: 2.5, oy: -0.06, w: 2.6, glow: 12, sp: 1.8, ph: 0.0, col: isLight ? [56, 152, 255] : [56, 189, 248], a: 0.82 },
      { span: 1.02, amp: 0.13, freq: 2.9, oy: 0.05, w: 2.0, glow: 10, sp: 1.5, ph: 2.1, col: isLight ? [37, 99, 235] : [224, 242, 254], a: 0.72 },
      { span: 0.88, amp: 0.11, freq: 3.3, oy: 0.0, w: 1.5, glow: 8, sp: 2.2, ph: 4.0, col: isLight ? [129, 140, 248] : [165, 180, 252], a: 0.62 }
    ];
    for (const r of ribbons) {
      const half = base * r.span * 0.82;
      const g = ctx.createLinearGradient(-half, 0, half, 0);
      g.addColorStop(0, `rgba(${r.col[0]},${r.col[1]},${r.col[2]},0)`);
      g.addColorStop(0.28, `rgba(${r.col[0]},${r.col[1]},${r.col[2]},${(alpha * r.a * 0.7).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(${isLight ? 255 : 248},${isLight ? 255 : 252},255,${(alpha * (isLight ? 0.92 : 0.95)).toFixed(3)})`);
      g.addColorStop(0.72, `rgba(${r.col[0]},${r.col[1]},${r.col[2]},${(alpha * r.a * 0.7).toFixed(3)})`);
      g.addColorStop(1, `rgba(${r.col[0]},${r.col[1]},${r.col[2]},0)`);

      const traceRibbon = () => {
        ctx.beginPath();
        const segs = 36;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const x = -half + t * half * 2;
          const env = Math.sin(t * Math.PI);
          const y = (r.oy + Math.sin(t * Math.PI * r.freq - phase * r.sp + r.ph) * r.amp + Math.cos(t * Math.PI * 1.4 + phase * 1.1) * 0.04) * base * (0.45 + 0.55 * env);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };

      traceRibbon();
      ctx.strokeStyle = g;
      ctx.lineWidth = r.glow;
      ctx.globalAlpha = 0.16;
      ctx.stroke();

      traceRibbon();
      ctx.lineWidth = r.w;
      ctx.globalAlpha = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  // 从主站到达时执行无缝色桥 + 流云散开
  if (root.classList.contains("from-home") && veil && veilCanvas && veilCtx) {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("from");
      u.searchParams.delete("homeMode");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch {}
    if (reduce) {
      root.classList.remove("from-home");
      veil.classList.remove("is-active", "is-clearing");
    } else {
      const dstDark = isDark();
      const dstRGB = dstDark ? [5, 6, 8] : [255, 255, 255];
      const srcRGB = [5, 6, 8];
      mainEl?.classList.add("is-entering");
      veil.classList.add("is-active", "is-clearing");
      const dur = 540;
      const t0 = performance.now();
      let revealed = false;
      const stepArrive = (now) => {
        const u = clamp01((now - t0) / dur);
        const { w, h } = sizeVeil();
        const rgb = dstDark ? srcRGB : bridgeColor(srcRGB, dstRGB, Math.min(1, u * 1.15));
        const bgAlpha = 1 - smoothstep(Math.max(0, (u - 0.12) / 0.88));
        veilCtx.clearRect(0, 0, w, h);
        if (bgAlpha > 0.004) {
          veilCtx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${bgAlpha.toFixed(3)})`;
          veilCtx.fillRect(0, 0, w, h);
        }
        const lightTone = (rgb[0] + rgb[1] + rgb[2]) / 765;
        const cloudA = (1 - smoothstep(u)) * 0.85;
        drawFlowCloud(veilCtx, w, h, w * 0.5, h * 0.5 - u * 16, 1 + u * 0.28, cloudA, u * 2.4, lightTone);
        if (!revealed && u >= 0.18) {
          revealed = true;
          mainEl?.classList.add("is-in");
        }
        if (u < 1) {
          veilRAF = requestAnimationFrame(stepArrive);
        } else {
          clearVeil();
          root.classList.remove("from-home");
          veil.classList.remove("is-active", "is-clearing");
          mainEl?.classList.remove("is-entering", "is-in");
        }
      };
      veilRAF = requestAnimationFrame(stepArrive);
    }
  }

  addEventListener("pageshow", (e) => {
    leavingHome = false;
    mainEl?.classList.remove("is-leaving");
    setPullUI(0);
    if (e.persisted) {
      clearVeil();
      root.classList.remove("from-home");
      veil?.classList.remove("is-active", "is-clearing");
      mainEl?.classList.remove("is-entering", "is-in");
    }
  });

  function setPullUI(ratio) {
    const r = gsap.utils.clamp(0, 1, ratio);
    if (backHome) {
      backHome.style.setProperty("--pull", r.toFixed(3));
      backHome.style.setProperty("--hint", r > 0.02 ? "1" : "0");
    }
    if (homeCue && !leavingHome) {
      homeCue.style.transform = r > 0.01 ? `translateY(${(-r * 8).toFixed(1)}px)` : "";
      homeCue.style.opacity = r > 0.01 ? String(Math.min(1, 0.78 + r * 0.22)) : "";
    }
    if (lutsSection && !reduce && !leavingHome) {
      lutsSection.style.transform = r > 0.01 ? `translateY(${(-r * 16).toFixed(1)}px)` : "";
    }
    if (!leavingHome && veil && veilCanvas && veilCtx && !root.classList.contains("from-home")) {
      if (r > 0.005) {
        veil.classList.add("is-active");
        const { w, h } = sizeVeil();
        veilCtx.clearRect(0, 0, w, h);
        const halfW = w * (0.14 + r * 0.24);
        const y = h - 10 - r * 18;
        drawBottomLine(veilCtx, w, y, halfW, Math.min(1, r * 1.15), r * 2.5, r * 2.2, isDark() ? 0 : 1);
      } else {
        clearVeil();
        veil.classList.remove("is-active");
      }
    }
  }

  function getTargetHomeMode() {
    try {
      const saved = sessionStorage.yuyeHomeMode;
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function leaveToHome() {
    if (leavingHome) return;
    leavingHome = true;
    const targetHomeMode = getTargetHomeMode();
    const targetUrl = `${HOME_BASE}?from=studio&homeMode=${targetHomeMode}#portfolio`;
    if (reduce || !veil || !veilCanvas || !veilCtx) { location.assign(targetUrl); return; }

    clearVeil();
    const srcRGB = isDark() ? [5, 6, 8] : [255, 255, 255];
    const dstRGB = targetHomeMode === "dark" ? [20, 22, 25] : [255, 255, 255];
    veil.classList.add("is-active");
    mainEl?.classList.add("is-leaving");

    const dur = 820;
    const t0 = performance.now();
    const stepLeave = (now) => {
      const u = clamp01((now - t0) / dur);
      const { w, h } = sizeVeil();
      const rgb = bridgeColor(srcRGB, dstRGB, Math.min(1, u / 0.86));
      const bgAlpha = smoothstep(u / 0.54);
      veilCtx.clearRect(0, 0, w, h);
      if (bgAlpha > 0.004) {
        veilCtx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${bgAlpha.toFixed(3)})`;
        veilCtx.fillRect(0, 0, w, h);
      }
      const lightTone = (rgb[0] + rgb[1] + rgb[2]) / 765;
      const lift = easeOutCubic(clamp01(u / 0.48));
      const lineY = (h - 24) + (h * 0.5 - (h - 24)) * lift;
      const lineHalf = w * 0.29 + (Math.min(120, w * 0.26) - w * 0.29) * lift;
      const lineAlpha = (1 - smoothstep((u - 0.30) / 0.35)) * Math.min(1, u * 6 + 0.55);
      drawBottomLine(veilCtx, w, lineY, lineHalf, lineAlpha, lift * 5.5, u * 4.6, lightTone);

      const bloom = easeInOutCubic(clamp01((u - 0.24) / 0.42));
      drawFlowCloud(veilCtx, w, h, w * 0.5, h * 0.5, 0.72 + 0.28 * bloom, bloom, u * 4.2, lightTone);

      if (u < 1) {
        veilRAF = requestAnimationFrame(stepLeave);
      } else {
        location.assign(targetUrl);
      }
    };
    veilRAF = requestAnimationFrame(stepLeave);
  }

  if (backHome) {
    backHome.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      leaveToHome();
    });
  }
  if (homeCue) {
    homeCue.addEventListener("click", () => leaveToHome());
  }
  const menuHomeLink = $('#links a[href="https://kangjs.cc/"]');
  if (menuHomeLink) {
    menuHomeLink.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      closeMenu();
      setTimeout(() => leaveToHome(), reduce ? 0 : 220);
    });
  }

  const atBottom = () => {
    if (isGrid || dlg.open) return false;
    const doc = document.documentElement;
    const vh = window.visualViewport ? window.visualViewport.height : Math.max(window.innerHeight, doc.clientHeight);
    const rem = doc.scrollHeight - (window.scrollY + vh);
    const lutsBot = lutsSection ? lutsSection.getBoundingClientRect().bottom - vh : rem;
    return rem <= 28 || lutsBot <= 28;
  };
  let pullSum = 0, pullAt = 0, settledAt = 0, pullResetT = 0;
  let touchStartX = null, touchStartY = null, touchAtBottom = false;

  addEventListener("wheel", (e) => {
    if (leavingHome || isGrid || dlg.open || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const now = performance.now();
    if (!atBottom()) { pullSum = 0; settledAt = now; setPullUI(0); return; }
    if (e.deltaY <= 0) { pullSum = 0; setPullUI(0); return; }
    if (now - settledAt < 180) return;
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (now - pullAt > 260) pullSum = 0;
    pullAt = now;
    pullSum += delta;
    setPullUI(pullSum / 140);
    clearTimeout(pullResetT);
    pullResetT = setTimeout(() => { pullSum = 0; setPullUI(0); }, 420);
    if (pullSum >= 140) leaveToHome();
  }, { passive: true });

  addEventListener("touchstart", (e) => {
    if (leavingHome || e.touches.length !== 1 || !atBottom()) {
      touchStartX = null; touchStartY = null; touchAtBottom = false;
      return;
    }
    touchAtBottom = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  addEventListener("touchmove", (e) => {
    if (!touchAtBottom || touchStartY === null || e.touches.length !== 1 || leavingHome) return;
    const dx = touchStartX - e.touches[0].clientX;
    const dy = touchStartY - e.touches[0].clientY;
    if (Math.abs(dx) > Math.abs(dy)) return;
    if (dy <= 0) { setPullUI(0); return; }
    if (dy > 6 && e.cancelable) e.preventDefault();
    const pullThreshold = Math.min(96, Math.max(64, innerHeight * 0.10));
    setPullUI(dy / pullThreshold);
    if (dy >= pullThreshold) {
      touchAtBottom = false;
      touchStartX = null;
      touchStartY = null;
      leaveToHome();
    }
  }, { passive: false });

  for (const ev of ["touchend", "touchcancel"]) {
    addEventListener(ev, () => {
      if (!leavingHome && touchAtBottom) setPullUI(0);
      touchStartX = null;
      touchStartY = null;
      touchAtBottom = false;
    }, { passive: true });
  }
})();
