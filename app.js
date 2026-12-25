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

  // === 4. 作品：GSAP Showreel 式抛物线 3D 弧形扇面 + 环境色彩弥散 ===
  const filmStage = $("#film-stage");
  const filmTrack = $("#film-track");
  const filmLink = $("#film-link");
  const filmTitle = $("#film-title");
  const filmSub = $("#film-sub");
  const worksBgTitle = $("#works-bg-title");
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
  let fPos = 0, fTarget = 0, fActiveIdx = -1, fDragMoved = false, fSkew = 0, fDirty = true;
  let fStepX = 440, fSpread = reduce ? 1 : 0.62, ambToggle = false;
  let fSpreadObj = { v: fSpread };

  // 轻柔的 ScrollTrigger 退场层次（仅在 3D 展台模式下启用）
  if (!reduce) {
    gsap.to(gearStage, {
      scale: 0.94,
      opacity: 0.48,
      ease: "none",
      scrollTrigger: {
        trigger: "#gear",
        start: "bottom 92%",
        end: "bottom 20%",
        scrub: true,
        onLeaveBack: () => { if (!isGrid) gsap.set(gearStage, { scale: 1, opacity: 1 }); }
      }
    });
    // 作品扇面随滚动物理展开
    gsap.to(fSpreadObj, {
      v: 1,
      ease: "power3.out",
      scrollTrigger: {
        trigger: "#works",
        start: "top 92%",
        end: "top 52%",
        scrub: 0.25,
        onUpdate: () => { fSpread = fSpreadObj.v; fDirty = true; }
      }
    });
    // 背景巨字反向视差
    gsap.to(worksBgTitle, {
      yPercent: -14,
      ease: "none",
      scrollTrigger: {
        trigger: "#works",
        start: "top bottom",
        end: "bottom top",
        scrub: true
      }
    });
  }

  function measureFilm() {
    fStepX = innerWidth < 700 ? Math.max(215, innerWidth * 0.62) : Math.min(440, innerWidth * 0.32);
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
    worksBgTitle.textContent = w.title.split("·")[0].trim().slice(0, 4);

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

  gsap.ticker.add(() => {
    const prev = fPos;
    if (fPos !== fTarget) {
      fPos += (fTarget - fPos) * (reduce ? 1 : 0.12);
      if (Math.abs(fTarget - fPos) < 0.0005) fPos = fTarget;
    }
    const moved = Math.abs(fPos - prev) > 0.0001;
    if (!moved && !fDirty && fSkew === 0) return;
    fDirty = false;

    const vel = (fPos - prev) * 16;
    if (!reduce) {
      if (Math.abs(vel) > 0.02) fSkew = gsap.utils.clamp(-4, 4, -vel * 4.2);
      else fSkew = Math.abs(fSkew) > 0.02 ? fSkew * 0.82 : 0;
    }

    const mobile = innerWidth < 700;
    const half = wCount / 2;
    const activeIdx = mod(Math.round(fPos), wCount);
    for (let i = 0; i < wCount; i++) {
      const c = filmCards[i];
      let d = mod(i - fPos + half, wCount) - half;
      const absD = Math.abs(d);
      if (absD > 2.6) { c.style.visibility = "hidden"; continue; }
      c.style.visibility = "visible";
      const ds = d * fSpread;
      const focus = Math.exp(-(absD * absD) * 1.12);
      const tx = ds * fStepX;
      const ty = ds * ds * (mobile ? 32 : 52);
      const rz = reduce ? 0 : ds * (mobile ? 7.5 : 10.5);
      const ry = reduce ? 0 : -gsap.utils.clamp(-2, 2, ds) * 15;
      const sc = (0.72 + 0.34 * focus) * (0.9 + 0.1 * fSpread);
      const op = gsap.utils.clamp(0, 1, 0.30 + 0.70 * focus);
      c.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px), 0) perspective(1200px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) skewX(${fSkew.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      c.style.opacity = op.toFixed(3);
      c.style.zIndex = String(Math.round(focus * 100));
      if (!reduce && filmImgs[i]) {
        filmImgs[i].style.transform = `translate3d(${(-gsap.utils.clamp(-2, 2, d) * 18).toFixed(1)}px,0,0) scale(1.08)`;
      }
    }
    setFilmCaption(activeIdx);
  });

  const filmProxy = document.createElement("div");
  let fStartPos = 0;
  Draggable.create(filmProxy, {
    type: "x",
    trigger: filmStage,
    minimumMovement: 4,
    onPress() { fStartPos = fTarget; fDragMoved = false; filmStage.classList.add("is-dragging"); },
    onDrag() { if (Math.abs(this.x) > 5) fDragMoved = true; fTarget = fStartPos - this.x / fStepX; },
    onRelease() { filmStage.classList.remove("is-dragging"); fTarget = Math.round(fTarget); gsap.set(filmProxy, { x: 0 }); }
  });
  Observer.create({
    target: filmStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        fTarget += self.deltaX / (fStepX * 0.9);
        clearTimeout(filmStage._t);
        filmStage._t = setTimeout(() => { fTarget = Math.round(fTarget); }, 130);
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
        fTarget = Math.round(fPos + d);
      }
    });
  });

  // === 5. 调色：无图、无色块 · 交互式 3D LUT 色彩空间晶格立方体 ===
  const lutStage = $("#lut-cube-stage");
  const lutMesh = $("#lut-mesh");
  const lutCanvas = $("#lut-cube");
  const lutCubeName = $("#lut-cube-name");
  const lutList = $("#lut-list");
  const ctx = lutCanvas ? lutCanvas.getContext("2d") : null;

  const lutState = {
    lr: DATA.luts[0].lift[0], lg: DATA.luts[0].lift[1], lb: DATA.luts[0].lift[2],
    mr: DATA.luts[0].gamma[0], mg: DATA.luts[0].gamma[1], mb: DATA.luts[0].gamma[2],
    hr: DATA.luts[0].gain[0], hg: DATA.luts[0].gain[1], hb: DATA.luts[0].gain[2],
    sat: DATA.luts[0].sat, contrast: DATA.luts[0].contrast, twist: DATA.luts[0].twist
  };

  let yaw = 0.62, pitch = -0.34, velYaw = 0, velPitch = 0, lutDragging = false, lutVisible = false;
  let cW = 0, cH = 0, cDpr = 1;

  function resizeLutCanvas() {
    if (!lutCanvas) return;
    cDpr = Math.min(devicePixelRatio || 1, 1.5);
    cW = lutCanvas.offsetWidth || 480;
    cH = lutCanvas.offsetHeight || 420;
    lutCanvas.width = Math.round(cW * cDpr);
    lutCanvas.height = Math.round(cH * cDpr);
    ctx.setTransform(cDpr, 0, 0, cDpr, 0, 0);
  }
  resizeLutCanvas();
  addEventListener("resize", resizeLutCanvas);

  // 预生成 6×6×6 = 216 色彩空间晶格顶点
  const N = 6;
  const lattice = [];
  for (let r = 0; r < N; r++) {
    for (let g = 0; g < N; g++) {
      for (let b = 0; b < N; b++) {
        lattice.push({ r: r / (N - 1), g: g / (N - 1), b: b / (N - 1) });
      }
    }
  }
  const idx3 = (r, g, b) => r * N * N + g * N + b;

  function transformRGB(r, g, b) {
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    let nr = luma + (r - luma) * lutState.sat;
    let ng = luma + (g - luma) * lutState.sat;
    let nb = luma + (b - luma) * lutState.sat;
    nr = (nr - 0.5) * lutState.contrast + 0.5;
    ng = (ng - 0.5) * lutState.contrast + 0.5;
    nb = (nb - 0.5) * lutState.contrast + 0.5;
    nr = Math.pow(Math.max(0.001, Math.min(1, nr * lutState.hr + lutState.lr * (1 - nr))), 1 / lutState.mr);
    ng = Math.pow(Math.max(0.001, Math.min(1, ng * lutState.hg + lutState.lg * (1 - ng))), 1 / lutState.mg);
    nb = Math.pow(Math.max(0.001, Math.min(1, nb * lutState.hb + lutState.lb * (1 - nb))), 1 / lutState.mb);
    // 微妙 S 型非线性扭曲（呈现 3D LUT 曲线张力）
    const tw = lutState.twist * Math.sin((nr + ng + nb) * Math.PI * 0.6);
    nr = Math.max(0, Math.min(1, nr + tw * 0.16));
    nb = Math.max(0, Math.min(1, nb - tw * 0.16));
    return [nr, ng, nb];
  }

  function renderLutCube(_, deltaMS) {
    if (!ctx || (!lutVisible && !lutDragging) || document.hidden) return;
    const dt = Math.min(0.05, deltaMS / 1000);
    if (!lutDragging) {
      if (!reduce) yaw += 0.2 * dt;
      yaw += velYaw * dt;
      pitch = gsap.utils.clamp(-0.95, 0.95, pitch + velPitch * dt);
      velYaw *= Math.exp(-dt * 4);
      velPitch *= Math.exp(-dt * 4);
    }

    ctx.clearRect(0, 0, cW, cH);
    const scale = Math.min(cW, cH) * 0.44;
    const cx = cW * 0.5;
    const cy = cH * 0.5;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch), sinX = Math.sin(pitch);

    const pts = lattice.map((v) => {
      const [cr, cg, cb] = transformRGB(v.r, v.g, v.b);
      let x = (cr - 0.5) * 1.05;
      let y = (0.5 - cg) * 1.05;
      let z = (cb - 0.5) * 1.05;
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const fov = 2.65 / (2.65 + z2);
      return {
        x: cx + x1 * scale * fov,
        y: cy + y2 * scale * fov,
        z: z2,
        fov,
        r: Math.round(cr * 255),
        g: Math.round(cg * 255),
        b: Math.round(cb * 255)
      };
    });

    // 绘制外层 12 条细微晶格线框
    const wireAlpha = isDark() ? 0.14 : 0.18;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark() ? `rgba(255,255,255,${wireAlpha})` : `rgba(17,22,29,${wireAlpha})`;
    const drawEdgeLine = (fn) => {
      ctx.beginPath();
      for (let k = 0; k < N; k++) {
        const p = pts[fn(k)];
        if (k === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    };
    for (const a of [0, N - 1]) {
      for (const b of [0, N - 1]) {
        drawEdgeLine((k) => idx3(k, a, b));
        drawEdgeLine((k) => idx3(a, k, b));
        drawEdgeLine((k) => idx3(a, b, k));
      }
    }

    // 深度排序绘制 216 枚发光色彩节点
    const sorted = pts.slice().sort((a, b) => b.z - a.z);
    for (const p of sorted) {
      const depth = gsap.utils.clamp(0.28, 1, (1.1 - p.z) * 0.62);
      const rad = (2.1 + 1.8 * p.fov) * (0.65 + 0.35 * depth);
      ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${depth.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  gsap.ticker.add(renderLutCube);

  ScrollTrigger.create({
    trigger: "#luts",
    start: "top bottom",
    end: "bottom top",
    onToggle: (self) => { lutVisible = self.isActive; if (lutVisible) renderLutCube(0, 16); }
  });

  // 拖拽自由旋转 3D LUT 晶格立方体
  const lutProxy = document.createElement("div");
  let lastLX = 0, lastLY = 0;
  Draggable.create(lutProxy, {
    type: "x,y",
    trigger: lutStage,
    onPress() {
      lutDragging = true;
      lutStage.classList.add("is-dragging");
      lastLX = this.x; lastLY = this.y;
      velYaw = 0; velPitch = 0;
    },
    onDrag() {
      const dx = this.x - lastLX;
      const dy = this.y - lastLY;
      lastLX = this.x; lastLY = this.y;
      yaw += dx * 0.009;
      pitch = gsap.utils.clamp(-0.95, 0.95, pitch + dy * 0.009);
      velYaw = dx * 0.16;
      velPitch = dy * 0.12;
      renderLutCube(0, 16);
    },
    onRelease() {
      lutDragging = false;
      lutStage.classList.remove("is-dragging");
      gsap.set(lutProxy, { x: 0, y: 0 });
    }
  });

  function applyLut(lut) {
    lutCubeName.textContent = lut.name;
    $$(".lut-row", lutList).forEach((el) => el.classList.toggle("is-active", el.dataset.id === lut.id));
    lutMesh.style.setProperty("--c1", lut.mesh[0]);
    lutMesh.style.setProperty("--c2", lut.mesh[1]);
    lutMesh.style.setProperty("--c3", lut.mesh[2]);
    gsap.to(lutState, {
      lr: lut.lift[0], lg: lut.lift[1], lb: lut.lift[2],
      mr: lut.gamma[0], mg: lut.gamma[1], mb: lut.gamma[2],
      hr: lut.gain[0], hg: lut.gain[1], hb: lut.gain[2],
      sat: lut.sat, contrast: lut.contrast, twist: lut.twist,
      duration: reduce ? 0 : 0.85,
      ease: "power3.out",
      overwrite: true,
      onUpdate: () => { if (lutVisible) renderLutCube(0, 16); }
    });
    velYaw += 0.45;
  }

  lutList.innerHTML = DATA.luts
    .map(
      (l, i) => `
      <div class="lut-row${i === 0 ? " is-active" : ""}" data-id="${l.id}" role="listitem">
        <span class="lut-orb" style="background:${l.orb};color:${l.mesh[1]}"></span>
        <span class="lut-row-name">${l.name}</span>
        <a href="${l.href}" aria-label="${l.name} .cube">.cube<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></a>
      </div>`
    )
    .join("");

  lutList.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (a && a.getAttribute("href") === "#") { e.preventDefault(); e.stopPropagation(); return; }
    const row = e.target.closest(".lut-row");
    if (!row) return;
    const lut = DATA.luts.find((x) => x.id === row.dataset.id);
    if (lut) applyLut(lut);
  });
  if (finePointer) {
    lutList.addEventListener("pointerenter", (e) => {
      const row = e.target.closest(".lut-row");
      if (!row) return;
      const lut = DATA.luts.find((x) => x.id === row.dataset.id);
      if (lut) applyLut(lut);
    }, true);
  }

  applyLut(DATA.luts[0]);
})();
