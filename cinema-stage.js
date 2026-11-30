/* =====================================================================
   المسرح السينمائي المصوّر — عالم فلفل وتوتا القصصي
   - لوحات ألوان مائية حقيقية تتفاعل فيها الشخصيات وجهًا لوجه
   - تبديل تلقائي للّقطات وحركة الكاميرا (Zoom / Pan) مع كل سطر وحوار
   - طبقة مؤثرات جوية ناعمة (فراشات، قلوب، مطر خفيف، بريق، قصاصات)
   - جاهز تلقائيًا لتشغيل مقاطع فيديو MP4 حقيقية لو أضيفت في videos/felfel/
   ===================================================================== */
(() => {
  "use strict";

  // لو أضفت لاحقًا مقاطع فيديو MP4 حقيقية في مجلد videos/felfel/، أضف أسماءها هنا
  window.FELFEL_VIDEOS = window.FELFEL_VIDEOS || [];

  // خريطة بديلة للأسماء التي لا تملك ملف JPG مستقل
  const IMG_ALIAS = {
    temp_sad: "go_play",
    misunderstanding: "angry_reply",
    toota_alone: "toota_house"
  };

  // لقطات وتبديلات مخصصة لكل مشهد ولكل سطر [imgName, shot, fx]
  // كل سطر يتغيّر بصريًا ليعبّر عن المعنى والشخصية المتحدثة!
  const SCENE_BEATS = {
    // 1. حديقة البداية
    garden: [
      { img: "garden_happy", shot: "wide",        fx: "butterflies" },
      { img: "garden",       shot: "focus-left",  fx: "petals" },
      { img: "garden",       shot: "focus-right", fx: "rain" }
    ],
    feel_toota:       [{ img: "garden",         shot: "focus-right", fx: "rain" }],
    feel_toota_yes:   [{ img: "toota_house",    shot: "focus-center", fx: "hearts" }],
    feel_toota_hint:  [{ img: "garden",         shot: "focus-right", fx: "rain" }],
    garden_decide:    [{ img: "garden",         shot: "wide",        fx: "dust" }],

    talk_direct: [
      { img: "talk_direct", shot: "wide",        fx: "petals" },
      { img: "talk_direct", shot: "focus-left",  fx: "dust" },
      { img: "talk_direct", shot: "focus-right", fx: "rain" }
    ],
    talk_direct_2: [
      { img: "talk_direct", shot: "focus-right", fx: "dust" },
      { img: "talk_direct", shot: "wide",        fx: "petals" }
    ],
    explain_kind: [
      { img: "direct_apology", shot: "focus-left",  fx: "hearts" },
      { img: "direct_apology", shot: "focus-right", fx: "sparkles" },
      { img: "bridge",         shot: "wide",        fx: "butterflies" }
    ],
    garden_flowers: [
      { img: "garden_flowers", shot: "focus-left",   fx: "butterflies" },
      { img: "garden_flowers", shot: "focus-center", fx: "sparkles" },
      { img: "garden_flowers", shot: "wide",         fx: "butterflies" }
    ],
    angry_reply: [
      { img: "angry_reply", shot: "focus-left",  fx: "dust" },
      { img: "angry_reply", shot: "focus-right", fx: "rain" },
      { img: "toota_house", shot: "wide",        fx: "rain" }
    ],
    go_play: [
      { img: "go_play", shot: "wide",         fx: "dust" },
      { img: "go_play", shot: "focus-center", fx: "dust" }
    ],
    go_play_2: [
      { img: "go_play", shot: "focus-left",  fx: "leaves" },
      { img: "go_play", shot: "focus-center", fx: "rain" },
      { img: "go_play", shot: "wide",        fx: "dust" }
    ],
    temp_sad: [
      { img: "go_play",     shot: "focus-center", fx: "rain" },
      { img: "toota_house", shot: "focus-right",  fx: "rain" }
    ],
    ask_meemo: [
      { img: "ask_meemo",         shot: "focus-left",  fx: "petals" },
      { img: "ask_meemo",         shot: "focus-right", fx: "sparkles" },
      { img: "toota_tells_meemo", shot: "wide",        fx: "dust" }
    ],
    meemo_report: [
      { img: "ask_meemo", shot: "focus-right", fx: "dust" },
      { img: "ask_meemo", shot: "focus-left",  fx: "sparkles" },
      { img: "ask_meemo", shot: "wide",        fx: "petals" }
    ],
    misunderstanding: [
      { img: "angry_reply",          shot: "focus-left",  fx: "dust" },
      { img: "ask_meemo",            shot: "focus-right", fx: "rain" },
      { img: "end_misunderstanding", shot: "wide",        fx: "rain" }
    ],

    // 2. بيت توتا
    toota_house: [
      { img: "toota_house", shot: "wide",         fx: "dust" },
      { img: "toota_house", shot: "focus-center", fx: "rain" },
      { img: "toota_house", shot: "focus-right",  fx: "rain" },
      { img: "toota_house", shot: "wide",         fx: "dust" }
    ],
    toota_tells_meemo: [
      { img: "toota_tells_meemo", shot: "wide",        fx: "dust" },
      { img: "toota_tells_meemo", shot: "focus-left",  fx: "rain" },
      { img: "toota_tells_meemo", shot: "focus-right", fx: "sparkles" }
    ],
    meemo_story: [
      { img: "toota_tells_meemo", shot: "focus-right", fx: "sparkles" },
      { img: "toota_tells_meemo", shot: "focus-left",  fx: "hearts" },
      { img: "toota_tells_meemo", shot: "wide",        fx: "butterflies" }
    ],
    toota_alone:     [{ img: "toota_house", shot: "focus-center", fx: "rain" }],
    feel_alone_yes:  [{ img: "toota_house", shot: "wide",         fx: "dust" }],
    feel_alone_hint: [{ img: "toota_house", shot: "focus-center", fx: "hearts" }],
    boody_knock: [
      { img: "boody_knock", shot: "wide",        fx: "dust" },
      { img: "boody_knock", shot: "focus-left",  fx: "hearts" },
      { img: "boody_knock", shot: "focus-right", fx: "sparkles" }
    ],
    toota_opens_boody: [
      { img: "boody_knock", shot: "wide",        fx: "hearts" },
      { img: "boody_knock", shot: "focus-left",  fx: "sparkles" },
      { img: "boody_knock", shot: "focus-right", fx: "butterflies" }
    ],
    toota_note: [
      { img: "toota_note", shot: "focus-center", fx: "sparkles" },
      { img: "toota_note", shot: "wide",         fx: "hearts" }
    ],
    toota_note_sent: [
      { img: "toota_note",     shot: "wide",         fx: "butterflies" },
      { img: "direct_apology", shot: "focus-center", fx: "hearts" }
    ],

    // 3. بيت فلفل
    felfel_house: [
      { img: "felfel_house", shot: "wide",         fx: "dust" },
      { img: "felfel_house", shot: "focus-center", fx: "rain" },
      { img: "felfel_house", shot: "wide",         fx: "dust" }
    ],
    feel_felfel_yes:  [{ img: "felfel_house", shot: "focus-center", fx: "sparkles" }],
    feel_felfel_hint: [{ img: "felfel_house", shot: "focus-center", fx: "hearts" }],
    felfel_decide:    [{ img: "felfel_house", shot: "wide",         fx: "dust" }],
    mirror_practice: [
      { img: "mirror_practice", shot: "wide",         fx: "dust" },
      { img: "mirror_practice", shot: "focus-center", fx: "sparkles" }
    ],
    mirror_retry: [
      { img: "mirror_practice", shot: "focus-left",  fx: "dust" },
      { img: "mirror_practice", shot: "focus-center", fx: "sparkles" }
    ],
    gift_prep: [
      { img: "gift_prep", shot: "focus-center", fx: "sparkles" },
      { img: "gift_prep", shot: "wide",         fx: "hearts" }
    ],
    direct_apology: [
      { img: "direct_apology", shot: "focus-left",  fx: "hearts" },
      { img: "direct_apology", shot: "focus-right", fx: "sparkles" },
      { img: "direct_apology", shot: "wide",        fx: "butterflies" }
    ],
    ask_boody: [
      { img: "ask_boody", shot: "wide",         fx: "dust" },
      { img: "ask_boody", shot: "focus-center", fx: "sparkles" }
    ],
    boody_gather: [
      { img: "boody_help", shot: "focus-center", fx: "sparkles" },
      { img: "boody_help", shot: "focus-left",   fx: "hearts" },
      { img: "plaza",      shot: "wide",         fx: "butterflies" }
    ],
    boody_listen: [
      { img: "boody_help", shot: "focus-center", fx: "sparkles" },
      { img: "boody_help", shot: "wide",         fx: "hearts" }
    ],
    boody_rephrase: [
      { img: "boody_help", shot: "focus-center", fx: "sparkles" },
      { img: "boody_help", shot: "focus-left",   fx: "hearts" }
    ],
    leave_it: [
      { img: "felfel_house",         shot: "focus-center", fx: "rain" },
      { img: "end_misunderstanding", shot: "wide",         fx: "rain" }
    ],

    // 4. جسر التفاهم
    bridge: [
      { img: "bridge", shot: "wide",         fx: "butterflies" },
      { img: "bridge", shot: "focus-center", fx: "sparkles" }
    ],
    bridge_toota_turn: [
      { img: "bridge",   shot: "focus-right", fx: "petals" },
      { img: "end_talk", shot: "focus-right", fx: "sparkles" },
      { img: "bridge",   shot: "focus-left",  fx: "dust" }
    ],
    bridge_interrupt: [
      { img: "bridge", shot: "focus-left",   fx: "dust" },
      { img: "bridge", shot: "focus-center", fx: "sparkles" },
      { img: "bridge", shot: "wide",         fx: "hearts" }
    ],
    bridge_felfel_turn: [
      { img: "bridge",      shot: "focus-left",  fx: "hearts" },
      { img: "end_talk",    shot: "focus-left",  fx: "sparkles" },
      { img: "end_talk",    shot: "focus-right", fx: "hearts" },
      { img: "end_friends", shot: "wide",        fx: "confetti" }
    ],

    // 5. ساحة الأصدقاء
    plaza: [
      { img: "plaza", shot: "wide",         fx: "butterflies" },
      { img: "plaza", shot: "focus-center", fx: "sparkles" },
      { img: "plaza", shot: "focus-right",  fx: "sparkles" }
    ],
    mirror_game:     [{ img: "plaza", shot: "focus-center", fx: "sparkles" }],
    mirror_game_try: [
      { img: "plaza", shot: "focus-center", fx: "hearts" },
      { img: "plaza", shot: "focus-left",   fx: "sparkles" }
    ],
    mirror_game_ok: [
      { img: "plaza",    shot: "focus-center", fx: "confetti" },
      { img: "end_team", shot: "wide",         fx: "confetti" }
    ],
    plaza_choice: [{ img: "plaza", shot: "wide", fx: "butterflies" }],

    // 6. ملعب الألعاب العادلة
    meadow: [
      { img: "meadow", shot: "wide",        fx: "butterflies" },
      { img: "meadow", shot: "focus-left",  fx: "sparkles" }
    ],
    unfair_race: [
      { img: "unfair_race", shot: "wide",         fx: "dust" },
      { img: "unfair_race", shot: "focus-right",  fx: "hearts" }
    ],
    hide_seek: [
      { img: "hide_seek", shot: "wide",         fx: "butterflies" },
      { img: "hide_seek", shot: "focus-center", fx: "sparkles" },
      { img: "hide_seek", shot: "focus-left",   fx: "sparkles" }
    ],
    treasure_start: [
      { img: "treasure_hunt", shot: "wide",       fx: "sparkles" },
      { img: "treasure_hunt", shot: "focus-top",  fx: "sparkles" }
    ],
    treasure_clue1_help: [
      { img: "treasure_hunt", shot: "focus-left", fx: "dust" },
      { img: "treasure_hunt", shot: "focus-top",  fx: "confetti" }
    ],
    treasure_clue1_ok: [
      { img: "treasure_hunt", shot: "focus-top",  fx: "sparkles" },
      { img: "treasure_hunt", shot: "wide",       fx: "confetti" }
    ],
    treasure_clue2: [
      { img: "treasure_hunt", shot: "focus-bottom", fx: "sparkles" },
      { img: "treasure_hunt", shot: "focus-right",  fx: "butterflies" }
    ],

    // النهايات الست الكاملة
    end_friends: [
      { img: "bridge",      shot: "wide",         fx: "hearts" },
      { img: "end_friends", shot: "focus-right",  fx: "hearts" },
      { img: "end_friends", shot: "focus-left",   fx: "sparkles" },
      { img: "end_friends", shot: "wide",         fx: "confetti" }
    ],
    end_talk: [
      { img: "plaza",    shot: "wide",         fx: "dust" },
      { img: "end_talk", shot: "focus-center", fx: "sparkles" },
      { img: "end_talk", shot: "wide",         fx: "hearts" }
    ],
    end_misunderstanding: [
      { img: "end_misunderstanding", shot: "wide",         fx: "rain" },
      { img: "end_misunderstanding", shot: "focus-center", fx: "rain" },
      { img: "end_misunderstanding", shot: "wide",         fx: "rain" }
    ],
    end_team: [
      { img: "plaza",    shot: "wide",         fx: "sparkles" },
      { img: "end_team", shot: "focus-center", fx: "hearts" },
      { img: "end_team", shot: "wide",         fx: "confetti" }
    ],
    end_treasure: [
      { img: "treasure_hunt", shot: "focus-bottom", fx: "sparkles" },
      { img: "end_treasure",  shot: "focus-center", fx: "hearts" },
      { img: "end_treasure",  shot: "wide",         fx: "confetti" }
    ],
    end_letter: [
      { img: "end_letter", shot: "wide",         fx: "hearts" },
      { img: "end_letter", shot: "focus-right",  fx: "sparkles" },
      { img: "end_letter", shot: "focus-left",   fx: "confetti" }
    ]
  };

  let mediaRoot = null, fxCanvas = null, fxCtx = null;
  let activeLayer = 0, layers = [], activeVideo = null;
  let currentImgKey = "", currentFx = "butterflies";
  let audioEl = null, paused = false, speaking = false;
  let particles = [], rafId = 0, lastTs = 0;

  function resolveImg(name) {
    return IMG_ALIAS[name] || name || "garden";
  }

  function buildParticles(kind) {
    particles = [];
    const count = kind === "rain" ? 42 : kind === "confetti" ? 36 : kind === "sparkles" ? 24 : kind === "hearts" ? 14 : kind === "butterflies" ? 7 : 16;
    const cols = ["#ffd154", "#ff8a3d", "#ef5d8f", "#45b86a", "#4f8ff0", "#ffffff"];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.04,
        vy: kind === "rain" ? (0.45 + Math.random() * 0.35) :
            kind === "confetti" ? (0.09 + Math.random() * 0.14) :
            kind === "hearts" ? -(0.04 + Math.random() * 0.06) :
            (Math.random() - 0.5) * 0.03,
        size: kind === "butterflies" ? (7 + Math.random() * 6) :
              kind === "hearts" ? (8 + Math.random() * 7) :
              kind === "sparkles" ? (3 + Math.random() * 4) :
              kind === "confetti" ? (5 + Math.random() * 5) :
              (3 + Math.random() * 4),
        phase: Math.random() * Math.PI * 2,
        color: cols[i % cols.length],
        alpha: 0.45 + Math.random() * 0.45
      });
    }
  }

  function drawHeart(ctx, x, y, s, col, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.15, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.55, -s * 1.15, s, -s * 0.35, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  }

  function drawStar(ctx, x, y, r, col, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      ctx.lineTo(Math.cos(ang + Math.PI / 4) * r * 0.32, Math.sin(ang + Math.PI / 4) * r * 0.32);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawButterfly(ctx, x, y, s, col, t) {
    const flap = 0.45 + 0.55 * Math.abs(Math.sin(t * 7));
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(-s * 0.48 * flap, -s * 0.2, s * 0.55 * flap, s * 0.38, -0.35, 0, Math.PI * 2);
    ctx.ellipse(s * 0.48 * flap, -s * 0.2, s * 0.55 * flap, s * 0.38, 0.35, 0, Math.PI * 2);
    ctx.ellipse(-s * 0.35 * flap, s * 0.25, s * 0.36 * flap, s * 0.25, 0.3, 0, Math.PI * 2);
    ctx.ellipse(s * 0.35 * flap, s * 0.25, s * 0.36 * flap, s * 0.25, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (!fxCanvas || !fxCtx) return;

    // تحديث شريط التقدّم السينمائي
    const prog = document.getElementById("vidProgress");
    if (prog) {
      if (audioEl && audioEl.duration && !Number.isNaN(audioEl.duration)) {
        prog.style.width = `${Math.min(100, (audioEl.currentTime / audioEl.duration) * 100)}%`;
      } else if (!speaking) {
        prog.style.width = "0%";
      }
    }

    if (paused) { lastTs = ts; return; }
    const dt = Math.min(0.05, (ts - (lastTs || ts)) / 1000);
    lastTs = ts;
    const t = ts / 1000;

    const w = fxCanvas.clientWidth, h = fxCanvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
      fxCanvas.width = Math.round(w * dpr);
      fxCanvas.height = Math.round(h * dpr);
    }

    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, w, h);

    for (const p of particles) {
      p.phase += dt * 2.2;
      if (currentFx === "rain") {
        p.x -= dt * 0.08;
        p.y += p.vy * dt;
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random() * 1.1; }
        if (p.x < -0.05) p.x = 1.05;
        fxCtx.strokeStyle = `rgba(175, 220, 255, ${p.alpha * 0.7})`;
        fxCtx.lineWidth = 1.6;
        fxCtx.beginPath();
        fxCtx.moveTo(p.x * w, p.y * h);
        fxCtx.lineTo(p.x * w - 5, p.y * h + 15);
        fxCtx.stroke();
      } else if (currentFx === "butterflies") {
        p.x += (Math.cos(p.phase * 0.5) * 0.035 + 0.015) * dt;
        p.y += Math.sin(p.phase * 1.1) * 0.03 * dt;
        if (p.x > 1.08) p.x = -0.08;
        if (p.y < 0.06) p.y = 0.08;
        if (p.y > 0.72) p.y = 0.70;
        drawButterfly(fxCtx, p.x * w, p.y * h, p.size, p.color, t + p.phase);
      } else if (currentFx === "hearts") {
        p.x += Math.sin(p.phase) * 0.02 * dt;
        p.y += p.vy * dt;
        if (p.y < -0.08) { p.y = 1.05; p.x = 0.1 + Math.random() * 0.8; }
        drawHeart(fxCtx, p.x * w, p.y * h, p.size, p.color === "#4f8ff0" ? "#ff7ca8" : "#ff6384", p.alpha * 0.78);
      } else if (currentFx === "sparkles") {
        p.y -= 0.015 * dt;
        if (p.y < 0.04) { p.y = 0.96; p.x = Math.random(); }
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(p.phase * 1.3));
        drawStar(fxCtx, p.x * w, p.y * h, p.size * (0.7 + tw * 0.6), "#fff3b0", p.alpha * tw);
      } else if (currentFx === "confetti") {
        p.x += Math.sin(p.phase) * 0.04 * dt;
        p.y += p.vy * dt;
        if (p.y > 1.06) { p.y = -0.06; p.x = Math.random(); }
        fxCtx.save();
        fxCtx.translate(p.x * w, p.y * h);
        fxCtx.rotate(p.phase);
        fxCtx.fillStyle = p.color;
        fxCtx.globalAlpha = 0.85;
        fxCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        fxCtx.restore();
      } else if (currentFx === "petals" || currentFx === "leaves") {
        p.x += (Math.sin(p.phase) * 0.03 - 0.012) * dt;
        p.y += (0.04 + Math.abs(p.vy)) * dt;
        if (p.y > 1.06) { p.y = -0.06; p.x = Math.random(); }
        fxCtx.save();
        fxCtx.translate(p.x * w, p.y * h);
        fxCtx.rotate(p.phase * 0.8);
        fxCtx.fillStyle = currentFx === "leaves" ? "#9ac965" : "#ffb7cf";
        fxCtx.globalAlpha = 0.7;
        fxCtx.beginPath();
        fxCtx.ellipse(0, 0, p.size * 1.1, p.size * 0.55, 0, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.restore();
      } else {
        // dust — ذرات ضوء شمس ناعمة
        p.x += Math.cos(p.phase * 0.4) * 0.01 * dt;
        p.y -= 0.012 * dt;
        if (p.y < -0.04) { p.y = 1.04; p.x = Math.random(); }
        fxCtx.fillStyle = `rgba(255, 248, 214, ${p.alpha * 0.55})`;
        fxCtx.beginPath();
        fxCtx.arc(p.x * w, p.y * h, p.size * 0.55, 0, Math.PI * 2);
        fxCtx.fill();
      }
    }
  }

  function showMedia(imgKey, shot) {
    if (!mediaRoot) return;
    const key = resolveImg(imgKey);
    const hasVideo = Array.isArray(window.FELFEL_VIDEOS) && window.FELFEL_VIDEOS.includes(key);

    if (hasVideo) {
      if (!activeVideo) {
        activeVideo = document.createElement("video");
        activeVideo.className = "stage-video";
        activeVideo.muted = true;
        activeVideo.loop = true;
        activeVideo.playsInline = true;
        mediaRoot.appendChild(activeVideo);
      }
      const vSrc = `videos/felfel/${key}.mp4`;
      if (!activeVideo.src.endsWith(vSrc)) {
        activeVideo.src = vSrc;
        activeVideo.play().catch(() => {});
      }
      activeVideo.classList.add("show");
      layers.forEach((l) => l.classList.remove("show"));
      currentImgKey = key;
      return;
    }

    if (activeVideo) {
      activeVideo.pause();
      activeVideo.classList.remove("show");
    }

    const curEl = layers[activeLayer];
    if (key === currentImgKey && curEl && curEl.classList.contains("show")) {
      // نفس اللوحة — فقط نحرّك الكاميرا بنعومة نحو المتحدث الجديد!
      curEl.dataset.shot = shot || "wide";
      return;
    }

    const nextIdx = 1 - activeLayer;
    const nextEl = layers[nextIdx];
    const url = `images/felfel/${key}.jpg`;

    const applyShot = () => {
      nextEl.dataset.shot = shot || "wide";
      nextEl.classList.add("show");
      if (curEl) curEl.classList.remove("show");
      activeLayer = nextIdx;
      currentImgKey = key;
    };

    nextEl.onerror = () => {
      // لو لم تتوفر الصورة لأي سبب، نعرض اللوحة الأساسية للحديقة بدل شاشة فارغة
      if (!nextEl.src.endsWith("garden.jpg")) nextEl.src = "images/felfel/garden.jpg";
    };
    nextEl.onload = applyShot;
    nextEl.src = url;
    if (nextEl.complete && nextEl.naturalWidth > 0) applyShot();
  }

  function defaultShotForWho(who, lineIdx) {
    if (who === "felfel") return "focus-left";
    if (who === "toota")  return "focus-right";
    if (who === "boody")  return "focus-center";
    if (who === "meemo")  return "focus-right";
    return lineIdx === 0 ? "wide" : "focus-center";
  }

  function defaultFxForScene(scene) {
    if (!scene) return "butterflies";
    if (scene.mood === "rainy" || scene.mood === "sad") return "rain";
    if (scene.mood === "celebrate") return "confetti";
    if (scene.mood === "happy") return "hearts";
    return "butterflies";
  }

  window.CinemaStage = {
    mount(mediaEl, canvasEl) {
      mediaRoot = mediaEl;
      fxCanvas = canvasEl;
      fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
      mediaRoot.innerHTML = "";
      layers = [0, 1].map(() => {
        const img = document.createElement("img");
        img.className = "stage-img";
        img.alt = "مشهد من قصة فلفل وتوتا";
        img.decoding = "async";
        mediaRoot.appendChild(img);
        return img;
      });
      buildParticles("butterflies");
      if (!rafId) rafId = requestAnimationFrame(tick);
    },

    setLine(sceneId, lineIdx, sceneObj, who, _text, audio) {
      audioEl = audio || null;
      speaking = Boolean(audio);
      paused = false;

      const beats = SCENE_BEATS[sceneId];
      const beat = (beats && beats[lineIdx]) || (beats && beats[beats.length - 1]) || null;
      const imgKey = (beat && beat.img) || (sceneObj && sceneObj.img) || "garden";
      const shot = (beat && beat.shot) || defaultShotForWho(who, lineIdx);
      const fx = (beat && beat.fx) || defaultFxForScene(sceneObj);

      if (fx !== currentFx) {
        currentFx = fx;
        buildParticles(fx);
      }

      showMedia(imgKey, shot);

      const pic = document.getElementById("pic");
      if (pic) {
        pic.classList.toggle("is-speaking", speaking);
        pic.classList.remove("is-paused");
      }
      if (activeVideo && activeVideo.classList.contains("show")) {
        activeVideo.play().catch(() => {});
      }
    },

    setIdle() {
      speaking = false;
      audioEl = null;
      const pic = document.getElementById("pic");
      if (pic) pic.classList.remove("is-speaking");
    },

    setPaused(isPaused) {
      paused = Boolean(isPaused);
      const pic = document.getElementById("pic");
      if (pic) pic.classList.toggle("is-paused", paused);
      if (activeVideo) {
        if (paused) activeVideo.pause();
        else if (activeVideo.classList.contains("show")) activeVideo.play().catch(() => {});
      }
    }
  };
})();
