(() => {
  "use strict";

  const DATA = window.YUYE_STUDIO;
  if (!DATA || typeof window.gsap === "undefined") return;

  gsap.registerPlugin(ScrollTrigger, Flip, Draggable, Observer);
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
      onToggle: (self) => { visible = self.isActive; }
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
      const rad = Math.min(w, h) * (0.31 + 0.012 * Math.sin(t * 0.9) + Math.min(0.05, spinEnergy * 0.04));

      ctx.clearRect(0, 0, w, h);

      // 大气光晕
      const wash = ctx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad * 2.1);
      wash.addColorStop(0, `rgba(${r},${g},${b},${dark ? 0.16 : 0.11})`);
      wash.addColorStop(0.55, `rgba(${r},${g},${b},${dark ? 0.05 : 0.035})`);
      wash.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);

      // 三段呼吸光弧（呼应首页流光环）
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
  const gearTabs = $("#gear-tabs");
  const viewToggle = $("#view-toggle");
  const gearStage = $("#gear-stage");
  const gearTrack = $("#gear-track");
  const gearName = $("#gear-name");
  const gearSub = $("#gear-sub");
  const gearDock = $("#gear-dock");
  const gearBgWord = $("#gear-bg-word");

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

  const bgX = gsap.quickTo(gearBgWord, "x", { duration: 1.0, ease: "power3.out" });
  const bgY = gsap.quickTo(gearBgWord, "y", { duration: 1.0, ease: "power3.out" });
  let gDirty = true;
  if (!reduce && finePointer) {
    gearStage.addEventListener("pointermove", (e) => {
      if (isGrid) return;
      const r = gearStage.getBoundingClientRect();
      pointerNX = (e.clientX - r.left) / r.width - 0.5;
      pointerNY = (e.clientY - r.top) / r.height - 0.5;
      bgX(-pointerNX * 50);
      bgY(-pointerNY * 24);
      gDirty = true;
    });
    gearStage.addEventListener("pointerleave", () => {
      pointerNX = 0; pointerNY = 0;
      bgX(0); bgY(0);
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

    $$(".gear-tab", gearTabs).forEach((b) => {
      const on = b.dataset.cat === cat;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on);
    });
    gearBgWord.textContent = cat;
    if (animate && !reduce) {
      gsap.fromTo(gearBgWord, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.5, ease: "power3.out" });
    }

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

  gearTabs.innerHTML = DATA.gearCategories
    .map((cat, i) => `<button type="button" class="gear-tab${i === 0 ? " is-active" : ""}" data-cat="${cat}" role="tab" aria-selected="${i === 0}">${cat}</button>`)
    .join("");
  gearTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".gear-tab");
    if (!btn || btn.dataset.cat === activeCat) return;
    loadCategory(btn.dataset.cat, true, 0);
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

  // === 4. 作品：弧面透视胶片带 (GSAP Observer + Draggable + quickSetter 速度倾斜 + 内图视差) ===
  const filmStage = $("#film-stage");
  const filmTrack = $("#film-track");
  const filmLink = $("#film-link");
  const filmTitle = $("#film-title");
  const filmSub = $("#film-sub");
  const works = DATA.works;
  const wCount = works.length;

  filmTrack.innerHTML = Array.from({ length: 3 })
    .map((_, copy) =>
      works
        .map(
          (w, i) => `
          <a class="film-card" href="${w.href}" target="_blank" rel="noopener" data-idx="${i}" ${copy !== 1 ? 'tabindex="-1" aria-hidden="true"' : ""}>
            <img src="${w.img}" alt="${w.title}" draggable="false">
          </a>`
        )
        .join("")
    )
    .join("");

  const filmCards = $$(".film-card", filmTrack);
  const filmImgs = filmCards.map((c) => c.querySelector("img"));
  const setFilmX = gsap.quickSetter(filmTrack, "x", "px");
  let fCardW = 510, fStep = 532, fPos = wCount, fTarget = wCount, fActiveIdx = -1, fDragMoved = false, fSkew = 0, fDirty = true;

  function measureFilm() {
    if (!filmCards[0]) return;
    fCardW = filmCards[0].getBoundingClientRect().width;
    fStep = fCardW + 22;
    setFilmX(innerWidth / 2 - fCardW / 2 - fPos * fStep);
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
    if (!first && !reduce) {
      gsap.fromTo([filmTitle, filmSub], { y: 8, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.34, ease: "power3.out" });
    }
    filmCards.forEach((c) => c.classList.toggle("is-active", Number(c.dataset.idx) === idx));
  }
  setFilmCaption(0);

  gsap.ticker.add(() => {
    const prev = fPos;
    if (fPos !== fTarget) {
      fPos += (fTarget - fPos) * (reduce ? 1 : 0.12);
      if (Math.abs(fTarget - fPos) < 0.0005) fPos = fTarget;
    }
    if (fPos < wCount * 0.5) { fPos += wCount; fTarget += wCount; fDirty = true; }
    else if (fPos > wCount * 2.5 - 1) { fPos -= wCount; fTarget -= wCount; fDirty = true; }

    const moved = Math.abs(fPos - prev) > 0.0001;
    if (!moved && !fDirty && fSkew === 0) return;
    fDirty = false;
    setFilmX(innerWidth / 2 - fCardW / 2 - fPos * fStep);

    const vel = (fPos - prev) * 16;
    if (!reduce) {
      if (Math.abs(vel) > 0.02) fSkew = gsap.utils.clamp(-4, 4, -vel * 4.2);
      else fSkew = Math.abs(fSkew) > 0.02 ? fSkew * 0.82 : 0;
    }

    filmCards.forEach((c, i) => {
      const d = i - fPos;
      if (Math.abs(d) > 3.2) return;
      const focus = Math.exp(-(d * d) * 0.85);
      const ry = reduce ? 0 : -gsap.utils.clamp(-2, 2, d) * 9;
      const sc = reduce ? 0.94 + 0.06 * focus : 0.88 + 0.12 * focus;
      c.style.transform = `perspective(1200px) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(3)}) skewX(${fSkew.toFixed(2)}deg)`;
      c.style.opacity = (0.34 + 0.66 * focus).toFixed(3);
      if (!reduce && filmImgs[i]) {
        filmImgs[i].style.transform = `translate3d(${(-gsap.utils.clamp(-2, 2, d) * 16).toFixed(1)}px,0,0) scale(1.07)`;
      }
    });
    setFilmCaption(mod(Math.round(fPos), wCount));
  });

  const filmProxy = document.createElement("div");
  let fStartPos = 0;
  Draggable.create(filmProxy, {
    type: "x",
    trigger: filmStage,
    minimumMovement: 4,
    onPress() { fStartPos = fTarget; fDragMoved = false; filmStage.classList.add("is-dragging"); },
    onDrag() { if (Math.abs(this.x) > 5) fDragMoved = true; fTarget = fStartPos - this.x / fStep; },
    onRelease() { filmStage.classList.remove("is-dragging"); fTarget = Math.round(fTarget); gsap.set(filmProxy, { x: 0 }); }
  });
  Observer.create({
    target: filmStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        fTarget += self.deltaX / (fStep * 0.9);
        clearTimeout(filmStage._t);
        filmStage._t = setTimeout(() => { fTarget = Math.round(fTarget); }, 130);
      }
    }
  });
  filmCards.forEach((el) => {
    el.addEventListener("click", (e) => {
      if (fDragMoved) { e.preventDefault(); return; }
      const idx = Number(el.dataset.idx);
      const curIdx = mod(Math.round(fTarget), wCount);
      if (idx !== curIdx) {
        e.preventDefault();
        let diff = idx - curIdx;
        if (diff > wCount / 2) diff -= wCount;
        if (diff < -wCount / 2) diff += wCount;
        fTarget = Math.round(fTarget) + diff;
      }
    });
  });

  // === 5. 调色：光学玻璃对比滑杆 + 空 .cube 占位 ===
  const lutStage = $("#lut-stage");
  const lutBefore = $("#lut-before");
  const lutAfter = $("#lut-after");
  const lutTint = $("#lut-tint");
  const lutLabelR = $("#lut-label-r");
  const lutDivider = $("#lut-divider");
  const lutStills = $("#lut-stills");
  const lutList = $("#lut-list");
  let splitPct = 50;

  function setSplit(pct) {
    splitPct = gsap.utils.clamp(4, 96, pct);
    lutStage.style.setProperty("--split", `${splitPct}%`);
    lutDivider.setAttribute("aria-valuenow", String(Math.round(splitPct)));
    gsap.set(lutDivider, { x: (splitPct / 100) * (lutStage.clientWidth || 1) });
  }

  function applyLut(lut) {
    lutAfter.style.filter = lut.filter;
    lutTint.style.background = lut.tint;
    lutLabelR.textContent = lut.name;
    $$(".lut-item", lutList).forEach((el) => el.classList.toggle("is-active", el.dataset.id === lut.id));
    if (!reduce) gsap.fromTo(lutAfter, { opacity: 0.72 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
  }

  lutStills.innerHTML = DATA.lutStills
    .map((s, i) => `<button type="button" class="still-btn${i === 0 ? " is-active" : ""}" data-src="${s.src}"><img src="${s.src}" alt=""><span>${s.label}</span></button>`)
    .join("");
  lutStills.addEventListener("click", (e) => {
    const btn = e.target.closest(".still-btn");
    if (!btn) return;
    lutBefore.src = btn.dataset.src;
    lutAfter.src = btn.dataset.src;
    $$(".still-btn", lutStills).forEach((b) => b.classList.toggle("is-active", b === btn));
  });

  lutList.innerHTML = DATA.luts
    .map(
      (l, i) => `
      <div class="lut-item${i === 0 ? " is-active" : ""}" data-id="${l.id}">
        <div class="lut-swatch">${l.swatches.map((hex) => `<span style="background:${hex}"></span>`).join("")}</div>
        <div class="lut-meta">
          <span>${l.name}</span>
          <a href="${l.href}">.cube</a>
        </div>
      </div>`
    )
    .join("");
  lutList.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (a && a.getAttribute("href") === "#") { e.preventDefault(); e.stopPropagation(); return; }
    const item = e.target.closest(".lut-item");
    if (!item) return;
    const lut = DATA.luts.find((x) => x.id === item.dataset.id);
    if (lut) applyLut(lut);
  });

  applyLut(DATA.luts[0]);
  setSplit(50);

  Draggable.create(lutDivider, {
    type: "x",
    bounds: lutStage,
    onPress() { lutStage.classList.add("is-sliding"); },
    onDrag() {
      const pct = gsap.utils.clamp(4, 96, (this.x / (lutStage.clientWidth || 1)) * 100);
      splitPct = pct;
      lutStage.style.setProperty("--split", `${pct}%`);
      lutDivider.setAttribute("aria-valuenow", String(Math.round(pct)));
    },
    onRelease() { lutStage.classList.remove("is-sliding"); }
  });
  lutStage.addEventListener("click", (e) => {
    if (e.target.closest("#lut-divider")) return;
    const r = lutStage.getBoundingClientRect();
    const to = gsap.utils.clamp(4, 96, ((e.clientX - r.left) / r.width) * 100);
    const o = { p: splitPct };
    gsap.to(o, { p: to, duration: reduce ? 0 : 0.3, ease: "power3.out", onUpdate: () => setSplit(o.p) });
  });
  lutDivider.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") setSplit(splitPct - 4);
    if (e.key === "ArrowRight") setSplit(splitPct + 4);
  });
  addEventListener("resize", () => setSplit(splitPct));
})();
