(() => {
  "use strict";

  const DATA = window.YUYE_STUDIO;
  if (!DATA || typeof window.gsap === "undefined") return;

  gsap.registerPlugin(ScrollTrigger, Flip, Draggable, Observer);
  gsap.config({ nullTargetWarn: false });

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const mod = (n, m) => ((n % m) + m) % m;

  // 顶栏当前态
  const navLinks = $$(".nav-pill a");
  ["gear", "works", "luts"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: "top 45%",
      end: "bottom 45%",
      onToggle: (self) => {
        if (!self.isActive) return;
        navLinks.forEach((a) => a.classList.toggle("is-active", a.dataset.nav === id));
      }
    });
  });

  // =========================================================
  // 1. 器材：大疆商城式 3D 透明底轮盘展示台
  // =========================================================
  const gearTabs = $("#gear-tabs");
  const gearStage = $("#gear-stage");
  const gearTrack = $("#gear-track");
  const gearName = $("#gear-name");
  const gearSub = $("#gear-sub");
  const gearDock = $("#gear-dock");
  const gearBgWord = $("#gear-bg-word");
  const gearPrev = $("#gear-prev");
  const gearNext = $("#gear-next");

  let activeCat = DATA.gearCategories[0];
  let catItems = [];
  let slideEls = [];
  let floatEls = [];
  let dockBtns = [];
  let gPos = 0;
  let gTarget = 0;
  let gActiveIdx = -1;
  let gDragMoved = false;
  let gDragging = false;
  let gStepX = 360;
  let activeBreath = null;

  // 背景大字与中心设备的微 3D 视差
  const bgX = gsap.quickTo(gearBgWord, "x", { duration: 1.0, ease: "power3.out" });
  const bgY = gsap.quickTo(gearBgWord, "y", { duration: 1.0, ease: "power3.out" });
  let pointerNX = 0;
  let pointerNY = 0;

  if (!reduce && finePointer) {
    gearStage.addEventListener("pointermove", (e) => {
      const r = gearStage.getBoundingClientRect();
      pointerNX = (e.clientX - r.left) / r.width - 0.5;
      pointerNY = (e.clientY - r.top) / r.height - 0.5;
      bgX(-pointerNX * 48);
      bgY(-pointerNY * 24);
    });
    gearStage.addEventListener("pointerleave", () => {
      pointerNX = 0;
      pointerNY = 0;
      bgX(0);
      bgY(0);
    });
  }

  function measureGear() {
    gStepX = innerWidth < 760 ? Math.max(210, innerWidth * 0.58) : Math.min(390, innerWidth * 0.27);
  }
  measureGear();
  addEventListener("resize", measureGear);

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
      const targetLeft = activeDock.offsetLeft - gearDock.clientWidth / 2 + activeDock.offsetWidth / 2;
      gearDock.scrollTo({ left: targetLeft, behavior: reduce ? "auto" : "smooth" });
    }

    if (activeBreath) {
      activeBreath.kill();
      activeBreath = null;
    }
    if (!reduce && floatEls[idx]) {
      activeBreath = gsap.to(floatEls[idx], {
        y: -8,
        duration: 3.1,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1
      });
    }
  }

  function shortestDelta(i, pos, count) {
    if (count < 4) return i - pos; // 数量少（如出行 3 件）不做循环，避免同屏重复
    const half = count / 2;
    return mod(i - pos + half, count) - half;
  }

  function renderGearFrame() {
    const count = slideEls.length;
    if (!count) return;
    if (!gDragging) {
      gPos += (gTarget - gPos) * (reduce ? 1 : 0.12);
      if (Math.abs(gTarget - gPos) < 0.0008) gPos = gTarget;
    }
    const idx = count < 4 ? Math.max(0, Math.min(count - 1, Math.round(gPos))) : mod(Math.round(gPos), count);

    for (let i = 0; i < count; i++) {
      const el = slideEls[i];
      const d = shortestDelta(i, gPos, count);
      const absD = Math.abs(d);
      if (absD > 2.45) {
        el.style.visibility = "hidden";
        continue;
      }
      el.style.visibility = "visible";
      const focus = Math.exp(-(absD * absD) * 1.18);
      const tx = d * gStepX;
      const tz = -absD * (innerWidth < 760 ? 150 : 210);
      let ry = -gsap.utils.clamp(-2, 2, d) * 24;
      let rx = 0;
      if (i === idx && !reduce && finePointer && !gDragging) {
        ry += pointerNX * 18;
        rx += -pointerNY * 12;
      }
      const scale = 0.56 + 0.44 * focus;
      const op = gsap.utils.clamp(0, 1, 0.12 + 0.88 * focus);
      const isCenter = i === idx;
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
  gsap.ticker.add(renderGearFrame);

  function loadCategory(cat, animate = true) {
    activeCat = cat;
    catItems = DATA.gear.filter((g) => g.cat === cat);
    gPos = 0;
    gTarget = 0;
    gActiveIdx = -1;

    $$(".gear-tab", gearTabs).forEach((b) => {
      const on = b.dataset.cat === cat;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on);
    });

    gearBgWord.textContent = cat;
    if (animate && !reduce) {
      gsap.fromTo(gearBgWord, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.55, ease: "power3.out" });
    }

    gearTrack.innerHTML = catItems
      .map(
        (item, i) => `
        <figure class="gear-slide" data-idx="${i}">
          <div class="gear-float">
            <img src="${item.img}" alt="${item.alt}" draggable="false">
          </div>
        </figure>`
      )
      .join("");

    slideEls = $$(".gear-slide", gearTrack);
    floatEls = $$(".gear-float", gearTrack);

    slideEls.forEach((el, i) => {
      el.addEventListener("click", () => {
        if (gDragMoved) return;
        const count = catItems.length;
        const d = shortestDelta(i, gPos, count);
        if (Math.abs(d) > 0.25) {
          gTarget = count < 4 ? i : gPos + d;
        }
      });
    });

    gearDock.innerHTML = catItems
      .map(
        (item, i) => `
        <button type="button" class="dock-item${i === 0 ? " is-active" : ""}" data-idx="${i}" role="tab" aria-label="${item.name}" title="${item.name}">
          <img src="${item.img}" alt="" draggable="false">
        </button>`
      )
      .join("");

    dockBtns = $$(".dock-item", gearDock);
    dockBtns.forEach((btn, i) => {
      btn.addEventListener("click", () => {
        const count = catItems.length;
        if (count < 4) {
          gTarget = i;
        } else {
          const d = shortestDelta(i, gPos, count);
          gTarget = gPos + d;
        }
      });
    });

    renderGearFrame();
    setActiveGearUI(0, animate);

    if (animate && !reduce) {
      gsap.fromTo(gearTrack, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out" });
    }
  }

  gearTabs.innerHTML = DATA.gearCategories
    .map((cat, i) => `<button type="button" class="gear-tab${i === 0 ? " is-active" : ""}" data-cat="${cat}" role="tab" aria-selected="${i === 0}">${cat}</button>`)
    .join("");
  gearTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".gear-tab");
    if (!btn || btn.dataset.cat === activeCat) return;
    loadCategory(btn.dataset.cat, true);
  });

  function stepGear(dir) {
    const count = catItems.length;
    if (count < 4) {
      gTarget = Math.max(0, Math.min(count - 1, Math.round(gTarget) + dir));
    } else {
      gTarget = Math.round(gTarget) + dir;
    }
  }
  gearPrev.addEventListener("click", () => stepGear(-1));
  gearNext.addEventListener("click", () => stepGear(1));

  // GSAP Draggable 驱动 3D 轮盘拖拽
  const gearProxy = document.createElement("div");
  let gStartPos = 0;
  Draggable.create(gearProxy, {
    type: "x",
    trigger: gearStage,
    minimumMovement: 4,
    onPress() {
      gStartPos = gPos;
      gDragging = true;
      gDragMoved = false;
      gearStage.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) gDragMoved = true;
      const count = catItems.length;
      const raw = gStartPos - this.x / gStepX;
      gPos = count < 4 ? gsap.utils.clamp(-0.25, count - 0.75, raw) : raw;
      gTarget = gPos;
    },
    onRelease() {
      gDragging = false;
      gearStage.classList.remove("is-dragging");
      const count = catItems.length;
      const snapped = Math.round(gPos);
      gTarget = count < 4 ? gsap.utils.clamp(0, count - 1, snapped) : snapped;
      gsap.set(gearProxy, { x: 0 });
    }
  });

  // GSAP Observer 支持触控板横向滚动
  Observer.create({
    target: gearStage,
    type: "wheel",
    onWheel: (self) => {
      if (Math.abs(self.deltaX) > Math.abs(self.deltaY) && Math.abs(self.deltaX) > 2) {
        const count = catItems.length;
        const next = gTarget + self.deltaX / (gStepX * 0.9);
        gTarget = count < 4 ? gsap.utils.clamp(0, count - 1, next) : next;
        clearTimeout(gearStage._t);
        gearStage._t = setTimeout(() => {
          const s = Math.round(gTarget);
          gTarget = count < 4 ? gsap.utils.clamp(0, count - 1, s) : s;
        }, 120);
      }
    }
  });

  addEventListener("keydown", (e) => {
    if (scrollY > innerHeight * 0.75) return;
    if (e.key === "ArrowLeft") stepGear(-1);
    if (e.key === "ArrowRight") stepGear(1);
  });

  loadCategory(DATA.gearCategories[0], false);

  // 首屏轻量入场
  if (!reduce) {
    gsap.from([".topbar", ".gear-tabs", ".gear-caption", ".gear-dock-wrap"], {
      y: 16,
      opacity: 0,
      duration: 0.7,
      stagger: 0.06,
      ease: "power3.out",
      clearProps: "transform,opacity"
    });
  }

  // =========================================================
  // 2. 作品：David Guba 式全宽胶片带 (GSAP Observer + Draggable + quickSetter 速度倾斜)
  // =========================================================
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
  const setFilmX = gsap.quickSetter(filmTrack, "x", "px");
  let fCardW = 520;
  let fStep = 540;
  let fPos = wCount;
  let fTarget = wCount;
  let fActiveIdx = -1;
  let fDragMoved = false;
  let fSkew = 0;

  function measureFilm() {
    if (!filmCards[0]) return;
    fCardW = filmCards[0].getBoundingClientRect().width;
    fStep = fCardW + 20;
    setFilmX(innerWidth / 2 - fCardW / 2 - fPos * fStep);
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
    fPos += (fTarget - fPos) * (reduce ? 1 : 0.12);
    if (Math.abs(fTarget - fPos) < 0.0005) fPos = fTarget;
    if (fPos < wCount * 0.5) {
      fPos += wCount;
      fTarget += wCount;
    } else if (fPos > wCount * 2.5 - 1) {
      fPos -= wCount;
      fTarget -= wCount;
    }
    setFilmX(innerWidth / 2 - fCardW / 2 - fPos * fStep);

    const vel = (fPos - prev) * 16;
    if (!reduce && Math.abs(vel) > 0.02) {
      fSkew = gsap.utils.clamp(-4, 4, -vel * 4.2);
      filmCards.forEach((c) => gsap.set(c, { skewX: fSkew }));
    } else if (Math.abs(fSkew) > 0.02) {
      fSkew *= 0.82;
      if (Math.abs(fSkew) <= 0.02) fSkew = 0;
      filmCards.forEach((c) => gsap.set(c, { skewX: fSkew }));
    }
    setFilmCaption(mod(Math.round(fPos), wCount));
  });

  const filmProxy = document.createElement("div");
  let fStartPos = 0;
  Draggable.create(filmProxy, {
    type: "x",
    trigger: filmStage,
    minimumMovement: 4,
    onPress() {
      fStartPos = fTarget;
      fDragMoved = false;
      filmStage.classList.add("is-dragging");
    },
    onDrag() {
      if (Math.abs(this.x) > 5) fDragMoved = true;
      fTarget = fStartPos - this.x / fStep;
    },
    onRelease() {
      filmStage.classList.remove("is-dragging");
      fTarget = Math.round(fTarget);
      gsap.set(filmProxy, { x: 0 });
    }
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
      if (fDragMoved) {
        e.preventDefault();
        return;
      }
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

  // =========================================================
  // 3. 调色：前后对比滑杆 + 空 .cube 占位
  // =========================================================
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
    if (!reduce) {
      gsap.fromTo(lutAfter, { opacity: 0.72 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
    }
  }

  lutStills.innerHTML = DATA.lutStills
    .map(
      (s, i) => `<button type="button" class="still-btn${i === 0 ? " is-active" : ""}" data-src="${s.src}"><img src="${s.src}" alt=""><span>${s.label}</span></button>`
    )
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
          <a href="${l.href}" data-empty-lut="${l.href === "#"}">.cube</a>
        </div>
      </div>`
    )
    .join("");

  lutList.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (a && a.getAttribute("href") === "#") {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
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
    onDrag() {
      const pct = gsap.utils.clamp(4, 96, (this.x / (lutStage.clientWidth || 1)) * 100);
      splitPct = pct;
      lutStage.style.setProperty("--split", `${pct}%`);
      lutDivider.setAttribute("aria-valuenow", String(Math.round(pct)));
    }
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
