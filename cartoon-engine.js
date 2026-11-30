/* =====================================================================
   محرّك الكرتون السينمائي الحيّ (60 FPS Canvas Cartoon + Real Lip-Sync)
   - يحوّل كل مقطع صوتي إلى مشهد كرتوني متحرك خاص بمحتواه بالضبط!
   - تحريك فم حقيقي متزامن مع صوت الـ MP3 عبر Web Audio API AnalyserNode
   - رمش عيون، حواجب متحركة، دموع، كاميرا سينمائية، وعناصر متحركة لكل جملة!
   ===================================================================== */
(() => {
  "use strict";

  const W = 1376, H = 768;

  // الإحداثيات الدقيقة للعيون والحواجب والفم على كل شخصية بدون فم (*_anim.png)
  const RIG = {
    felfel: {
      ar: 266 / 479, hBase: 365,
      mouth: [0.575, 0.502, 0.088],
      eyes:  [[0.405, 0.425, 0.055], [0.705, 0.408, 0.055]],
      brows: [[0.385, 0.352], [0.705, 0.335]],
      skin: "#fdfcf2", ink: "#593529"
    },
    toota: {
      ar: 204 / 371, hBase: 300,
      mouth: [0.655, 0.342, 0.11],
      eyes:  [[0.42, 0.255, 0.072], [0.815, 0.245, 0.072]],
      brows: [[0.385, 0.165], [0.815, 0.155]],
      skin: "#d3de89", ink: "#3c5928"
    },
    meemo: {
      ar: 288 / 404, hBase: 325,
      mouth: [0.585, 0.382, 0.095],
      eyes:  [[0.45, 0.275, 0.044], [0.705, 0.268, 0.044]],
      brows: [[0.43, 0.195], [0.71, 0.19]],
      skin: "#f9d6be", ink: "#593424"
    },
    boody: {
      ar: 284 / 456, hBase: 390,
      mouth: [0.495, 0.336, 0.078],
      eyes:  [[0.35, 0.255, 0.032], [0.64, 0.255, 0.032]],
      brows: [[0.33, 0.175], [0.67, 0.175]],
      skin: "#f2dfca", ink: "#543522"
    }
  };

  // تحميل صور الشخصيات المجهّزة للأنيميشن مسبقاً
  const SPRITES = {};
  Object.keys(RIG).forEach((k) => {
    const im = new Image();
    im.src = `images/felfel/chars/${k}_anim.png?v1`;
    SPRITES[k] = im;
  });

  // ===================================================================
  //  محلل الصوت الحقيقي لتحريك الفم (Real-Time Audio Lip-Sync!)
  // ===================================================================
  let analyser = null, freqData = null, timeData = null;
  const connectedAudios = new WeakSet();

  function attachAudioForLipSync(audioEl, audioCtx) {
    if (!audioEl || !audioCtx) return;
    try {
      if (!analyser) {
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.45;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        timeData = new Uint8Array(analyser.fftSize);
        analyser.connect(audioCtx.destination);
      }
      if (!connectedAudios.has(audioEl)) {
        audioEl.crossOrigin = "anonymous";
        const src = audioCtx.createMediaElementSource(audioEl);
        src.connect(analyser);
        connectedAudios.add(audioEl);
      }
    } catch (e) {
      // في حال الفتح المحلي file:// نستخدم fallback تلقائي سلس
    }
  }

  function sampleMouthLevel(t, isSpeaking, audioEl) {
    if (!isSpeaking) return { open: 0, round: 0 };
    if (analyser && timeData && audioEl && !audioEl.paused && !audioEl.ended) {
      analyser.getByteTimeDomainData(timeData);
      let sum = 0;
      for (let i = 0; i < timeData.length; i++) {
        const v = (timeData[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / timeData.length);
      if (rms > 0.004) {
        analyser.getByteFrequencyData(freqData);
        let low = 0, mid = 0;
        for (let i = 1; i < 8; i++) low += freqData[i];
        for (let i = 8; i < 24; i++) mid += freqData[i];
        const open = Math.min(1, Math.max(0, (rms - 0.014) * 6.8));
        const round = low > mid * 1.15 ? 0.75 : 0.25;
        return { open, round };
      }
    }
    // موجة نطق مقطعية ناعمة كبديل لو المتصفح حجب AnalyserNode محلياً
    const wave = Math.abs(Math.sin(t * 14.5)) * 0.65 + Math.abs(Math.sin(t * 7.2 + 1.3)) * 0.35;
    const pause = Math.sin(t * 2.7) > -0.78 ? 1 : 0.08;
    return { open: wave * pause * 0.85, round: (Math.sin(t * 5.3) + 1) * 0.4 };
  }

  // ===================================================================
  //  إخراج سينمائي خاص لكل مقطع (Per-Line Shot Direction!)
  //  كل سطر صوتي يحصل على خلفية + كاميرا + حركة شخصيات + تعابير + عناصر متحركة!
  // ===================================================================
  const CUSTOM_SHOTS = {
    // --- 1. حديقة البداية ---
    garden_0: { bg: "garden", cam: [0, 0, 1.0], props: ["butterflies", "ball_play"],
      chars: { felfel: { x: 430, y: 695, emo: "happy", act: "hop" }, toota: { x: 920, y: 695, emo: "happy", act: "hop" } } },
    garden_1: { bg: "garden", cam: [-160, -35, 1.28], props: ["ball_hold", "anger_sparks"],
      chars: { felfel: { x: 485, y: 695, emo: "angry", act: "talk" }, toota: { x: 965, y: 695, emo: "surprised", act: "stepback" } } },
    garden_2: { bg: "garden", cam: [175, -20, 1.24], props: ["sad_cloud"],
      chars: { felfel: { x: 355, y: 695, emo: "think", act: "idle" }, toota: { x: 1030, y: 700, emo: "cry", act: "walkaway", flip: true } } },

    feel_toota_0: { bg: "garden", cam: [185, -35, 1.32], props: ["sad_cloud", "question_heart"],
      chars: { felfel: { x: 340, y: 695, emo: "think" }, toota: { x: 940, y: 700, emo: "cry" } } },
    feel_toota_yes_0: { bg: "garden", cam: [120, -25, 1.18], props: ["hearts", "butterflies"],
      chars: { felfel: { x: 440, y: 695, emo: "think" }, toota: { x: 910, y: 700, emo: "sad" } } },
    feel_toota_hint_0: { bg: "garden", cam: [180, -35, 1.3], props: ["sad_cloud"],
      chars: { felfel: { x: 360, y: 695, emo: "think" }, toota: { x: 930, y: 700, emo: "cry" } } },
    garden_decide_0: { bg: "garden", cam: [-40, -10, 1.08], props: ["butterflies"],
      chars: { felfel: { x: 480, y: 695, emo: "think", act: "hop" }, toota: { x: 970, y: 695, emo: "sad" }, meemo: { x: 730, y: 650, emo: "happy", s: 0.85 } } },

    // --- المسار الأول: الحديث المباشر ---
    talk_direct_0: { bg: "garden", cam: [-80, -20, 1.16], props: ["butterflies"],
      chars: { felfel: { x: 540, y: 695, emo: "worried", act: "walkin" }, toota: { x: 870, y: 695, emo: "sad" } } },
    talk_direct_1: { bg: "garden", cam: [-130, -30, 1.26], props: [],
      chars: { felfel: { x: 545, y: 695, emo: "worried" }, toota: { x: 875, y: 695, emo: "sad" } } },
    talk_direct_2: { bg: "garden", cam: [140, -30, 1.28], props: ["sad_cloud"],
      chars: { felfel: { x: 515, y: 695, emo: "surprised" }, toota: { x: 875, y: 695, emo: "cry" } } },
    talk_direct_2_0: { bg: "garden", cam: [120, -25, 1.24], props: ["butterflies"],
      chars: { felfel: { x: 515, y: 695, emo: "think" }, toota: { x: 870, y: 695, emo: "sad" } } },
    talk_direct_2_1: { bg: "garden", cam: [-40, -15, 1.12], props: ["question_heart"],
      chars: { felfel: { x: 520, y: 695, emo: "think" }, toota: { x: 870, y: 695, emo: "sad" } } },

    explain_kind_0: { bg: "garden", cam: [-110, -25, 1.24], props: ["hearts"],
      chars: { felfel: { x: 545, y: 695, emo: "happy" }, toota: { x: 855, y: 695, emo: "surprised" } } },
    explain_kind_1: { bg: "garden", cam: [110, -25, 1.24], props: ["hearts", "sparkles"],
      chars: { felfel: { x: 545, y: 695, emo: "happy" }, toota: { x: 855, y: 695, emo: "happy", act: "hop" } } },
    explain_kind_2: { bg: "garden", cam: [0, -10, 1.1], props: ["hearts", "rainbow", "butterflies"],
      chars: { felfel: { x: 560, y: 695, emo: "laugh", act: "hop" }, toota: { x: 830, y: 695, emo: "laugh", act: "hop" } } },

    garden_flowers_0: { bg: "garden", cam: [0, 10, 1.1], props: ["butterflies", "ladybug"],
      chars: { felfel: { x: 500, y: 695, emo: "happy" }, toota: { x: 860, y: 695, emo: "happy" } } },
    garden_flowers_1: { bg: "garden", cam: [80, 35, 1.25], props: ["butterflies", "ladybug", "sparkles"],
      chars: { felfel: { x: 520, y: 695, emo: "surprised" }, toota: { x: 840, y: 695, emo: "laugh" } } },
    garden_flowers_2: { bg: "garden", cam: [-90, 10, 1.22], props: ["butterflies", "ladybug", "hearts"],
      chars: { felfel: { x: 520, y: 695, emo: "laugh", act: "hop" }, toota: { x: 840, y: 695, emo: "happy" } } },

    angry_reply_0: { bg: "garden", cam: [-140, -30, 1.28], props: ["anger_sparks"],
      chars: { felfel: { x: 470, y: 695, emo: "angry" }, toota: { x: 920, y: 695, emo: "cry" } } },
    angry_reply_1: { bg: "garden", cam: [150, -25, 1.26], props: ["sad_cloud"],
      chars: { felfel: { x: 420, y: 695, emo: "angry" }, toota: { x: 960, y: 695, emo: "cry", flip: true } } },
    angry_reply_2: { bg: "garden_rain", cam: [180, -10, 1.15], props: ["sad_cloud"],
      chars: { felfel: { x: 350, y: 695, emo: "worried" }, toota: { x: 1080, y: 695, emo: "cry", act: "walkaway", flip: true } } },

    // --- المسار الثاني: اللعب وحده ---
    go_play_0: { bg: "garden", cam: [0, 0, 1.05], props: ["ball_play"],
      chars: { felfel: { x: 650, y: 695, emo: "happy", act: "hop" } } },
    go_play_1: { bg: "garden", cam: [-60, -20, 1.2], props: ["ball_play"],
      chars: { felfel: { x: 650, y: 695, emo: "happy", act: "hop" } } },
    go_play_2_0: { bg: "garden", cam: [70, 15, 1.15], props: ["ball_lost"],
      chars: { felfel: { x: 520, y: 695, emo: "sad" } } },
    go_play_2_1: { bg: "garden", cam: [-110, -25, 1.26], props: ["ball_lost", "sad_cloud"],
      chars: { felfel: { x: 540, y: 695, emo: "sad" } } },
    temp_sad_0: { bg: "garden_rain", cam: [0, 0, 1.06], props: ["sad_cloud", "ball_lost"],
      chars: { felfel: { x: 410, y: 695, emo: "sad" }, toota: { x: 980, y: 695, emo: "cry" } } },

    // --- المسار الثالث: ميمو ---
    ask_meemo_0: { bg: "garden", cam: [-90, -20, 1.2], props: ["butterflies"],
      chars: { felfel: { x: 460, y: 695, emo: "worried" }, meemo: { x: 860, y: 695, emo: "happy", act: "hop" } } },
    ask_meemo_1: { bg: "garden", cam: [110, -25, 1.24], props: ["sparkles"],
      chars: { felfel: { x: 450, y: 695, emo: "think" }, meemo: { x: 860, y: 695, emo: "laugh", act: "hop" } } },
    ask_meemo_2: { bg: "garden", cam: [110, -15, 1.16], props: ["hearts"],
      chars: { meemo: { x: 540, y: 695, emo: "happy" }, toota: { x: 890, y: 695, emo: "sad" } } },
    meemo_report_0: { bg: "garden", cam: [90, -25, 1.22], props: [],
      chars: { felfel: { x: 470, y: 695, emo: "surprised" }, meemo: { x: 870, y: 695, emo: "worried" } } },
    meemo_report_1: { bg: "garden", cam: [60, -20, 1.2], props: ["question_heart"],
      chars: { felfel: { x: 470, y: 695, emo: "think" }, meemo: { x: 870, y: 695, emo: "calm" } } },
    misunderstanding_0: { bg: "garden_rain", cam: [-120, -25, 1.25], props: ["anger_sparks"],
      chars: { felfel: { x: 450, y: 695, emo: "angry", flip: true }, meemo: { x: 880, y: 695, emo: "worried" } } },
    misunderstanding_1: { bg: "garden_rain", cam: [110, -25, 1.24], props: ["sad_cloud"],
      chars: { felfel: { x: 430, y: 695, emo: "angry" }, meemo: { x: 880, y: 695, emo: "sad" } } },

    // --- 2. بيت توتا ---
    toota_house_0: { bg: "toota_room", cam: [0, -10, 1.08], props: ["paint_cup"],
      chars: { toota: { x: 688, y: 690, emo: "sad" } } },
    toota_house_1: { bg: "toota_room", cam: [0, -35, 1.3], props: ["paint_cup", "sad_cloud"],
      chars: { toota: { x: 688, y: 690, emo: "cry" } } },
    toota_house_2: { bg: "toota_room", cam: [20, -30, 1.26], props: ["paint_cup"],
      chars: { toota: { x: 688, y: 690, emo: "cry" } } },
    toota_tells_meemo_0: { bg: "toota_room", cam: [0, -10, 1.1], props: ["hearts"],
      chars: { toota: { x: 515, y: 690, emo: "sad" }, meemo: { x: 875, y: 690, emo: "worried" } } },
    toota_tells_meemo_1: { bg: "toota_room", cam: [-120, -25, 1.26], props: [],
      chars: { toota: { x: 515, y: 690, emo: "cry" }, meemo: { x: 875, y: 690, emo: "worried" } } },
    toota_tells_meemo_2: { bg: "toota_room", cam: [120, -25, 1.24], props: ["sparkles"],
      chars: { toota: { x: 515, y: 690, emo: "surprised" }, meemo: { x: 875, y: 690, emo: "happy", act: "hop" } } },
    meemo_story_0: { bg: "toota_room", cam: [80, -30, 1.18], props: ["banana_thought"],
      chars: { toota: { x: 500, y: 690, emo: "surprised" }, meemo: { x: 880, y: 690, emo: "laugh", act: "hop" } } },
    meemo_story_1: { bg: "toota_room", cam: [-110, -25, 1.26], props: ["banana_thought", "sparkles"],
      chars: { toota: { x: 500, y: 690, emo: "laugh", act: "hop" }, meemo: { x: 880, y: 690, emo: "laugh" } } },
    meemo_story_2: { bg: "toota_room", cam: [0, -10, 1.12], props: ["hearts"],
      chars: { toota: { x: 515, y: 690, emo: "happy" }, meemo: { x: 875, y: 690, emo: "happy", act: "hop" } } },

    boody_knock_0: { bg: "toota_room", cam: [110, -10, 1.12], props: ["tea_door"],
      chars: { toota: { x: 470, y: 690, emo: "surprised" }, boody: { x: 910, y: 695, emo: "happy" } } },
    boody_knock_1: { bg: "toota_room", cam: [140, -25, 1.24], props: ["tea_door", "hearts"],
      chars: { toota: { x: 470, y: 690, emo: "happy" }, boody: { x: 900, y: 695, emo: "happy" } } },
    toota_opens_boody_0: { bg: "toota_room", cam: [0, -10, 1.12], props: ["tea_door", "hearts"],
      chars: { toota: { x: 500, y: 690, emo: "calm" }, boody: { x: 875, y: 695, emo: "calm" } } },
    toota_opens_boody_1: { bg: "toota_room", cam: [110, -25, 1.24], props: ["question_heart", "sparkles"],
      chars: { toota: { x: 500, y: 690, emo: "surprised" }, boody: { x: 875, y: 695, emo: "happy" } } },
    toota_opens_boody_2: { bg: "toota_room", cam: [-110, -25, 1.24], props: ["sparkles", "hearts"],
      chars: { toota: { x: 500, y: 690, emo: "happy", act: "hop" }, boody: { x: 875, y: 695, emo: "happy" } } },

    toota_note_0: { bg: "toota_room", cam: [-40, -15, 1.18], props: ["card_draw", "sparkles"],
      chars: { toota: { x: 470, y: 690, emo: "happy" } } },
    toota_note_1: { bg: "toota_room", cam: [40, 0, 1.22], props: ["card_draw", "butterflies"],
      chars: { toota: { x: 470, y: 690, emo: "think" } } },
    toota_note_sent_0: { bg: "garden", cam: [0, -10, 1.08], props: ["card_fly", "hearts"],
      chars: { felfel: { x: 440, y: 695, emo: "surprised" }, toota: { x: 960, y: 695, emo: "happy" } } },
    toota_note_sent_1: { bg: "garden", cam: [-120, -25, 1.24], props: ["card_fly", "sparkles"],
      chars: { felfel: { x: 470, y: 695, emo: "laugh", act: "hop" }, toota: { x: 950, y: 695, emo: "happy" } } },

    // --- 3. بيت فلفل ---
    felfel_house_0: { bg: "felfel_room", cam: [0, -10, 1.1], props: ["think_cloud"],
      chars: { felfel: { x: 688, y: 695, emo: "think" } } },
    felfel_house_1: { bg: "felfel_room", cam: [0, -35, 1.28], props: ["think_cloud"],
      chars: { felfel: { x: 688, y: 695, emo: "sad" } } },
    mirror_practice_0: { bg: "felfel_room", cam: [0, -10, 1.12], props: ["mirror"],
      chars: { felfel: { x: 495, y: 695, emo: "think" } } },
    mirror_practice_1: { bg: "felfel_room", cam: [-80, -25, 1.22], props: ["mirror", "sparkles"],
      chars: { felfel: { x: 495, y: 695, emo: "worried" } } },
    mirror_retry_0: { bg: "felfel_room", cam: [-70, -20, 1.22], props: ["mirror", "sad_cloud"],
      chars: { felfel: { x: 495, y: 695, emo: "surprised" } } },
    gift_prep_0: { bg: "felfel_room", cam: [0, -10, 1.14], props: ["gift_box", "sparkles"],
      chars: { felfel: { x: 485, y: 695, emo: "laugh", act: "hop" } } },
    gift_prep_1: { bg: "felfel_room", cam: [70, 10, 1.22], props: ["gift_box", "hearts"],
      chars: { felfel: { x: 485, y: 695, emo: "happy" } } },
    direct_apology_0: { bg: "garden", cam: [-90, -20, 1.22], props: ["gift_box", "hearts"],
      chars: { felfel: { x: 525, y: 695, emo: "happy" }, toota: { x: 875, y: 695, emo: "surprised" } } },
    direct_apology_1: { bg: "garden", cam: [100, -20, 1.24], props: ["gift_box", "hearts", "sparkles"],
      chars: { felfel: { x: 525, y: 695, emo: "happy" }, toota: { x: 875, y: 695, emo: "laugh", act: "hop" } } },
    direct_apology_2: { bg: "garden", cam: [0, -10, 1.08], props: ["rainbow", "hearts", "butterflies"],
      chars: { felfel: { x: 545, y: 695, emo: "laugh", act: "hop" }, toota: { x: 845, y: 695, emo: "laugh", act: "hop" } } },

    ask_boody_0: { bg: "plaza", cam: [0, -10, 1.1], props: ["hearts"],
      chars: { felfel: { x: 375, y: 695, emo: "worried" }, boody: { x: 688, y: 695, emo: "calm" }, toota: { x: 1005, y: 695, emo: "sad" } } },
    ask_boody_1: { bg: "plaza", cam: [0, -35, 1.25], props: ["sparkles"],
      chars: { felfel: { x: 375, y: 695, emo: "think" }, boody: { x: 688, y: 695, emo: "happy" }, toota: { x: 1005, y: 695, emo: "calm" } } },

    // --- 4. جسر التفاهم + زهرة الكلام! ---
    bridge_0: { bg: "bridge", cam: [0, -10, 1.06], props: ["butterflies"],
      chars: { felfel: { x: 495, y: 615, emo: "calm" }, toota: { x: 880, y: 615, emo: "calm" } } },
    bridge_1: { bg: "bridge", cam: [0, -25, 1.18], props: ["talking_flower_center", "sparkles"],
      chars: { felfel: { x: 390, y: 615, emo: "surprised" }, boody: { x: 688, y: 615, emo: "happy", s: 0.92 }, toota: { x: 985, y: 615, emo: "happy" } } },
    bridge_toota_turn_0: { bg: "bridge", cam: [110, -20, 1.22], props: ["talking_flower_right", "sparkles"],
      chars: { felfel: { x: 490, y: 615, emo: "calm" }, toota: { x: 865, y: 615, emo: "calm" } } },
    bridge_toota_turn_1: { bg: "bridge", cam: [135, -30, 1.28], props: ["talking_flower_right"],
      chars: { felfel: { x: 490, y: 615, emo: "think" }, toota: { x: 865, y: 615, emo: "worried" } } },
    bridge_interrupt_0: { bg: "bridge", cam: [-130, -30, 1.28], props: ["anger_sparks", "talking_flower_right"],
      chars: { felfel: { x: 515, y: 615, emo: "surprised", act: "hop" }, toota: { x: 865, y: 615, emo: "surprised" } } },
    bridge_interrupt_1: { bg: "bridge", cam: [0, -20, 1.16], props: ["talking_flower_right"],
      chars: { felfel: { x: 410, y: 615, emo: "worried" }, boody: { x: 688, y: 615, emo: "calm", s: 0.92 }, toota: { x: 960, y: 615, emo: "calm" } } },
    bridge_felfel_turn_0: { bg: "bridge", cam: [-110, -20, 1.22], props: ["talking_flower_left", "sparkles"],
      chars: { felfel: { x: 510, y: 615, emo: "happy" }, toota: { x: 865, y: 615, emo: "happy" } } },
    bridge_felfel_turn_1: { bg: "bridge", cam: [-130, -30, 1.28], props: ["talking_flower_left", "hearts"],
      chars: { felfel: { x: 510, y: 615, emo: "happy" }, toota: { x: 865, y: 615, emo: "happy" } } },
    bridge_felfel_turn_2: { bg: "bridge", cam: [120, -30, 1.26], props: ["hearts", "rainbow"],
      chars: { felfel: { x: 510, y: 615, emo: "laugh" }, toota: { x: 865, y: 615, emo: "laugh", act: "hop" } } },
    bridge_felfel_turn_3: { bg: "bridge", cam: [0, -15, 1.06], props: ["rainbow", "hearts", "butterflies"],
      chars: { felfel: { x: 530, y: 615, emo: "laugh", act: "hop" }, toota: { x: 845, y: 615, emo: "laugh", act: "hop" } } },

    // --- 5. ساحة الأصدقاء ---
    plaza_0: { bg: "plaza", cam: [0, 0, 1.05], props: ["butterflies"],
      chars: { felfel: { x: 280, y: 695, emo: "calm", s: 0.92 }, toota: { x: 535, y: 695, emo: "calm", s: 0.92 }, boody: { x: 830, y: 695, emo: "happy", s: 0.95 }, meemo: { x: 1100, y: 695, emo: "happy", s: 0.92 } } },
    plaza_1: { bg: "plaza", cam: [110, -30, 1.24], props: ["sparkles"],
      chars: { felfel: { x: 280, y: 695, emo: "think", s: 0.92 }, toota: { x: 535, y: 695, emo: "calm", s: 0.92 }, boody: { x: 830, y: 695, emo: "happy", s: 0.95 }, meemo: { x: 1100, y: 695, emo: "calm", s: 0.92 } } },
    mirror_game_0: { bg: "plaza", cam: [90, -30, 1.22], props: ["question_heart", "sparkles"],
      chars: { felfel: { x: 300, y: 695, emo: "happy", s: 0.9 }, toota: { x: 540, y: 695, emo: "happy", s: 0.9 }, boody: { x: 830, y: 695, emo: "happy", s: 0.95 }, meemo: { x: 1095, y: 695, emo: "happy", s: 0.9 } } },
    mirror_game_ok_1: { bg: "plaza", cam: [0, -10, 1.08], props: ["confetti_live", "hearts"],
      chars: { felfel: { x: 280, y: 695, emo: "laugh", act: "hop", s: 0.92 }, toota: { x: 535, y: 695, emo: "laugh", act: "hop", s: 0.92 }, boody: { x: 830, y: 695, emo: "laugh", act: "hop", s: 0.95 }, meemo: { x: 1100, y: 695, emo: "laugh", act: "hop", s: 0.92 } } },

    // --- 6. ملعب الألعاب العادلة ومغامرة الكنز ---
    meadow_0: { bg: "meadow", cam: [0, 0, 1.04], props: ["butterflies", "sparkles"],
      chars: { felfel: { x: 290, y: 700, emo: "laugh", act: "hop", s: 0.92 }, toota: { x: 540, y: 700, emo: "happy", s: 0.92 }, meemo: { x: 835, y: 700, emo: "laugh", act: "hop", s: 0.92 }, boody: { x: 1095, y: 700, emo: "happy", s: 0.94 } } },
    unfair_race_0: { bg: "meadow", cam: [40, 0, 1.08], props: ["race_line"],
      chars: { felfel: { x: 1055, y: 695, emo: "laugh", act: "hop" }, toota: { x: 265, y: 700, emo: "sad" } } },
    unfair_race_1: { bg: "meadow", cam: [-80, -20, 1.18], props: ["race_line"],
      chars: { felfel: { x: 640, y: 695, emo: "worried" }, toota: { x: 350, y: 700, emo: "sad" } } },
    hide_seek_0: { bg: "garden", cam: [60, 10, 1.15], props: ["hide_rocks", "sparkles"],
      chars: { felfel: { x: 370, y: 695, emo: "surprised" }, meemo: { x: 615, y: 680, emo: "surprised" }, toota: { x: 960, y: 700, emo: "laugh", s: 0.85 } } },
    hide_seek_1: { bg: "garden", cam: [80, -10, 1.16], props: ["hide_rocks", "hearts"],
      chars: { felfel: { x: 465, y: 695, emo: "laugh", act: "hop" }, meemo: { x: 690, y: 685, emo: "laugh" }, toota: { x: 960, y: 700, emo: "laugh", act: "hop", s: 0.9 } } },
    treasure_start_0: { bg: "meadow", cam: [90, -20, 1.18], props: ["treasure_key", "sparkles"],
      chars: { felfel: { x: 270, y: 700, emo: "happy", s: 0.9 }, toota: { x: 520, y: 700, emo: "happy", s: 0.9 }, meemo: { x: 820, y: 700, emo: "happy", s: 0.9 }, boody: { x: 1080, y: 700, emo: "happy", s: 0.94 } } },
    treasure_start_1: { bg: "meadow", cam: [40, -45, 1.2], props: ["treasure_key", "sparkles"],
      chars: { felfel: { x: 330, y: 700, emo: "surprised", s: 0.9 }, meemo: { x: 760, y: 670, emo: "laugh", act: "hop", s: 0.92 }, boody: { x: 1060, y: 700, emo: "happy", s: 0.92 } } },
    treasure_clue1_ok_0: { bg: "meadow", cam: [20, -40, 1.22], props: ["treasure_key_got", "sparkles"],
      chars: { meemo: { x: 688, y: 560, emo: "laugh", act: "hop" }, felfel: { x: 340, y: 700, emo: "laugh", s: 0.9 }, toota: { x: 1020, y: 700, emo: "laugh", s: 0.9 } } },
    treasure_clue2_0: { bg: "meadow", cam: [-40, 35, 1.2], props: ["glow_pebbles", "sparkles"],
      chars: { felfel: { x: 320, y: 700, emo: "think", s: 0.9 }, toota: { x: 610, y: 700, emo: "happy", s: 0.95 }, boody: { x: 1040, y: 700, emo: "happy", s: 0.94 } } },

    // --- النهايات الست ---
    end_friends_0: { bg: "garden", cam: [0, -10, 1.08], props: ["rainbow", "hearts", "butterflies"],
      chars: { felfel: { x: 510, y: 695, emo: "happy" }, toota: { x: 865, y: 695, emo: "happy" } } },
    end_friends_3: { bg: "garden", cam: [0, -15, 1.06], props: ["rainbow", "confetti_live", "ball_play", "hearts"],
      chars: { felfel: { x: 490, y: 695, emo: "laugh", act: "hop" }, toota: { x: 880, y: 695, emo: "laugh", act: "hop" } } },
    end_talk_0: { bg: "bridge", cam: [0, -10, 1.1], props: ["talking_flower_center"],
      chars: { felfel: { x: 430, y: 615, emo: "calm" }, toota: { x: 705, y: 615, emo: "calm" }, boody: { x: 1015, y: 625, emo: "happy", s: 0.94 } } },
    end_misunderstanding_0: { bg: "garden_rain", cam: [0, 0, 1.06], props: ["sad_cloud"],
      chars: { felfel: { x: 325, y: 695, emo: "sad", flip: true }, toota: { x: 1055, y: 695, emo: "cry", flip: true } } },
    end_team_2: { bg: "plaza", cam: [0, -10, 1.06], props: ["rainbow", "confetti_live", "hearts"],
      chars: { felfel: { x: 280, y: 695, emo: "laugh", act: "hop", s: 0.92 }, toota: { x: 535, y: 695, emo: "laugh", act: "hop", s: 0.92 }, meemo: { x: 830, y: 695, emo: "laugh", act: "hop", s: 0.92 }, boody: { x: 1095, y: 695, emo: "laugh", act: "hop", s: 0.95 } } },
    end_treasure_0: { bg: "meadow", cam: [0, 10, 1.12], props: ["treasure_chest", "glow_pebbles", "sparkles"],
      chars: { toota: { x: 520, y: 700, emo: "laugh", act: "hop" }, felfel: { x: 260, y: 700, emo: "surprised", s: 0.9 }, meemo: { x: 880, y: 700, emo: "laugh", s: 0.9 }, boody: { x: 1125, y: 700, emo: "laugh", s: 0.94 } } },
    end_treasure_2: { bg: "meadow", cam: [0, -10, 1.06], props: ["treasure_chest", "rainbow", "confetti_live"],
      chars: { toota: { x: 510, y: 700, emo: "laugh", act: "hop" }, felfel: { x: 265, y: 700, emo: "laugh", act: "hop", s: 0.92 }, meemo: { x: 885, y: 700, emo: "laugh", act: "hop", s: 0.92 }, boody: { x: 1125, y: 700, emo: "laugh", act: "hop", s: 0.95 } } },
    end_letter_0: { bg: "garden", cam: [0, -10, 1.08], props: ["friendship_board", "rainbow", "hearts"],
      chars: { felfel: { x: 410, y: 695, emo: "laugh", act: "hop" }, toota: { x: 965, y: 695, emo: "laugh", act: "hop" } } }
  };

  // مولّد لقطات ذكي لأي مقطع لم يُخصّص يدوياً (يختار الخلفية والمشاعر وتكبير الكاميرا تلقائياً على المتحدث!)
  function buildAutoShot(sceneId, lineIdx, scene, who, text) {
    const placeToBg = {
      garden: scene.mood === "rainy" || scene.mood === "sad" ? "garden_rain" : "garden",
      toota_house: "toota_room",
      felfel_house: "felfel_room",
      bridge: "bridge",
      plaza: "plaza",
      meadow: "meadow"
    };
    const bg = placeToBg[scene.place] || "garden";

    // استنتاج الشعور من نص الجملة نفسها!
    let emo = "happy";
    if (/غضب|تغضبين|أفعل شيئ|أحتاج|أفسد|لا لا/.test(text)) emo = "angry";
    else if (/حزن|دمع|يبك|حزين|وحيد|ملل|ممل|آسف|ندم/.test(text)) emo = "sad";
    else if (/واو|مفاج|يا سلام|أحسنتم|رائع|نحتفل|فرح|برافو|كنز/.test(text)) emo = "laugh";
    else if (/؟|لماذا|تفتكر|في رأيك|ماذا|فكّر|هل/.test(text)) emo = "think";

    // تحديد الشخصيات الموجودة في هذا المكان
    let chars = {};
    const yFloor = bg === "bridge" ? 615 : 695;
    if (bg === "toota_room") {
      chars.toota = { x: 560, y: 690, emo: who === "toota" ? emo : "calm" };
      if (who === "meemo" || /ميمو/.test(text)) chars.meemo = { x: 890, y: 690, emo: who === "meemo" ? emo : "happy" };
      if (who === "boody" || /بودي/.test(text)) chars.boody = { x: 890, y: 695, emo: who === "boody" ? emo : "calm" };
      if (Object.keys(chars).length === 1) chars.toota.x = 688;
    } else if (bg === "felfel_room") {
      chars.felfel = { x: 688, y: 695, emo: who === "felfel" ? emo : "think" };
      if (who === "boody" || /بودي/.test(text)) { chars.felfel.x = 470; chars.boody = { x: 885, y: 695, emo: "calm" }; }
    } else if (bg === "plaza" || bg === "meadow") {
      chars = {
        felfel: { x: 280, y: yFloor, emo: who === "felfel" || who === "all" ? emo : "happy", s: 0.92, act: who === "all" ? "hop" : "idle" },
        toota:  { x: 535, y: yFloor, emo: who === "toota"  || who === "all" ? emo : "happy", s: 0.92, act: who === "all" ? "hop" : "idle" },
        meemo:  { x: 830, y: yFloor, emo: who === "meemo"  || who === "all" ? emo : "happy", s: 0.92, act: who === "all" ? "hop" : "idle" },
        boody:  { x: 1095, y: yFloor, emo: who === "boody" || who === "all" ? emo : "happy", s: 0.94, act: who === "all" ? "hop" : "idle" }
      };
    } else {
      chars = {
        felfel: { x: 495, y: yFloor, emo: who === "felfel" ? emo : (emo === "sad" ? "worried" : "happy") },
        toota:  { x: 880, y: yFloor, emo: who === "toota" ? emo : (emo === "angry" ? "sad" : "happy") }
      };
    }

    // تقريب الكاميرا بسلاسة على المتحدث في هذا المقطع!
    let cam = [0, -10, 1.08];
    if (who !== "n" && who !== "all" && chars[who]) {
      const targetX = (chars[who].x - W / 2) * 0.45;
      cam = [targetX, -28, 1.24];
    }

    const props = [];
    if (/مطر|غيمة|سوء الفهم/.test(text) || bg === "garden_rain") props.push("sad_cloud");
    if (/قلب|حب|آسف|تصالح|صداقة|لطيف/.test(text)) props.push("hearts");
    if (/قوس قزح|رائع|أحسنت|نحتفل/.test(text)) props.push("rainbow", "sparkles");
    if (/مرآة/.test(text)) props.push("mirror");
    if (/كنز/.test(text)) props.push("treasure_chest");
    if (/بطاقة|رسالة/.test(text)) props.push("card_draw");
    if (/هدية|مفاجأة|زهرة|كعكة/.test(text)) props.push("gift_box");
    if (!props.length && bg === "garden") props.push("butterflies");

    return { bg, cam, props, chars };
  }

  // ===================================================================
  //  رسم الخلفيات الكرتونية الدافئة (Canvas 2D)
  // ===================================================================
  function drawCloud(ctx, x, y, s, dark) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = dark ? "#b0c0cf" : "#fffdf7";
    ctx.strokeStyle = dark ? "#7a8c9e" : "#d8eaf5";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-42, 8, 28, 0, Math.PI * 2);
    ctx.arc(-10, -10, 34, 0, Math.PI * 2);
    ctx.arc(28, -4, 30, 0, Math.PI * 2);
    ctx.arc(54, 12, 22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawTree(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = "#9a6840"; ctx.strokeStyle = "#613e22"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 125); ctx.lineTo(-11, 0); ctx.lineTo(11, 0); ctx.lineTo(17, 125); ctx.closePath(); ctx.fill(); ctx.stroke();
    const puffs = [[-48, -16, 54, "#79bf63"], [48, -14, 50, "#85ca6d"], [0, -60, 64, "#98d87d"]];
    puffs.forEach(([px, py, r, col]) => {
      ctx.fillStyle = col; ctx.strokeStyle = "#4d823b"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  function drawFlower(ctx, x, y, col, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = col;
    [[0, -11], [11, 0], [0, 11], [-11, 0]].forEach(([fx, fy]) => { ctx.beginPath(); ctx.arc(fx, fy, 8, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = "#ffd154"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBackground(ctx, bg, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (bg === "garden_rain") {
      sky.addColorStop(0, "#97aec2"); sky.addColorStop(0.6, "#c9d7e3"); sky.addColorStop(1, "#e8eff5");
    } else if (bg === "toota_room" || bg === "felfel_room") {
      sky.addColorStop(0, bg === "toota_room" ? "#edf8f0" : "#fff5de");
      sky.addColorStop(1, bg === "toota_room" ? "#d9eedf" : "#f5deb8");
    } else {
      sky.addColorStop(0, "#8ad4f7"); sky.addColorStop(0.6, "#d7f2ff"); sky.addColorStop(1, "#fff5db");
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    if (bg === "toota_room" || bg === "felfel_room") {
      // أرضية خشبية دافئة + سجادة + نافذة دائرية مشمسة
      ctx.fillStyle = "#e3bf8c"; ctx.fillRect(0, 535, W, 233);
      ctx.strokeStyle = "#b5854f"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 535); ctx.lineTo(W, 535); ctx.stroke();
      ctx.fillStyle = bg === "toota_room" ? "#b7e4c7" : "#f7c797";
      ctx.strokeStyle = bg === "toota_room" ? "#529972" : "#c78344";
      ctx.beginPath(); ctx.ellipse(W / 2, 655, 360, 62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // نافذة دائرية
      ctx.save();
      ctx.beginPath(); ctx.arc(W / 2, 225, 118, 0, Math.PI * 2); ctx.fillStyle = "#bde8fc"; ctx.fill();
      ctx.strokeStyle = "#b37b46"; ctx.lineWidth = 12; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 - 118, 225); ctx.lineTo(W / 2 + 118, 225); ctx.moveTo(W / 2, 107); ctx.lineTo(W / 2, 343); ctx.lineWidth = 7; ctx.stroke();
      ctx.restore();
      if (bg === "felfel_room") {
        // ستائر جزر لطيفة على الجنبين
        ctx.fillStyle = "#ff9b6a"; ctx.strokeStyle = "#9c4d26"; ctx.lineWidth = 4;
        ctx.fillRect(100, 60, 125, 310); ctx.strokeRect(100, 60, 125, 310);
        ctx.fillRect(1150, 60, 125, 310); ctx.strokeRect(1150, 60, 125, 310);
      }
      return;
    }

    // شمس وسحب متحركة
    if (bg !== "garden_rain") {
      const sunG = ctx.createRadialGradient(1150, 115, 20, 1150, 115, 145);
      sunG.addColorStop(0, "rgba(255,246,173,0.95)"); sunG.addColorStop(1, "rgba(255,224,120,0)");
      ctx.fillStyle = sunG; ctx.beginPath(); ctx.arc(1150, 115, 145, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe27a"; ctx.strokeStyle = "#e0ad42"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(1150, 115, 50, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const drift = Math.sin(t * 0.25) * 35;
    drawCloud(ctx, 230 + drift, 108, 1.0, bg === "garden_rain");
    drawCloud(ctx, 740 - drift * 0.8, 92, 0.88, bg === "garden_rain");

    // العشب الأخضر
    const gr = ctx.createLinearGradient(0, 420, 0, H);
    gr.addColorStop(0, "#a6dd7c"); gr.addColorStop(1, "#74bc58");
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(0, 445); ctx.quadraticCurveTo(380, 385, 760, 435); ctx.quadraticCurveTo(1100, 385, W, 430); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

    if (bg === "bridge") {
      // النهر المتلألئ + الجسر الخشبي المقوّس
      const rv = ctx.createLinearGradient(460, 440, 920, H);
      rv.addColorStop(0, "#75ccf2"); rv.addColorStop(1, "#4aa4db");
      ctx.fillStyle = rv;
      ctx.beginPath(); ctx.moveTo(470, 445); ctx.quadraticCurveTo(688, 500, 906, 445); ctx.lineTo(1090, H); ctx.lineTo(286, H); ctx.closePath(); ctx.fill();
      // لمعات ماء متحركة
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 4; ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        const wy = 590 + i * 26, wx = 560 + ((i * 77 + Math.sin(t * 2 + i) * 28) % 240);
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 38, wy); ctx.stroke();
      }
      // الجسر الخشبي
      ctx.fillStyle = "#d99f62"; ctx.strokeStyle = "#7a4c1d"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(160, 585); ctx.quadraticCurveTo(688, 450, 1216, 585); ctx.lineTo(1216, 650); ctx.quadraticCurveTo(688, 515, 160, 650); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(180, 520); ctx.quadraticCurveTo(688, 390, 1196, 520); ctx.lineWidth = 9; ctx.stroke();
    } else if (bg === "plaza" || bg === "meadow") {
      ctx.fillStyle = "#f5e1be"; ctx.strokeStyle = "#ccb083"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(W / 2, 648, 540, 108, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawTree(ctx, 145, 325, 1.15); drawTree(ctx, 1235, 320, 1.18);
      // أعلام احتفالية ترفرف
      const flagCols = ["#ff6b6b", "#ffd166", "#4dabf7", "#69db7c", "#b197fc", "#ff922b"];
      ctx.strokeStyle = "#6b4528"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(130, 160); ctx.quadraticCurveTo(688, 240 + Math.sin(t * 2) * 8, 1246, 160); ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const fx = 190 + i * 100, dip = Math.sin((i / 9) * Math.PI) * 48 + Math.sin(t * 2 + i * 0.4) * 5;
        ctx.fillStyle = flagCols[i % flagCols.length]; ctx.strokeStyle = "#6b4528"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(fx, 168 + dip); ctx.lineTo(fx + 66, 172 + dip); ctx.lineTo(fx + 33, 224 + dip); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (bg === "meadow") {
        // خيمة ألعاب ملونة في الخلفية
        ctx.fillStyle = "#ff758f"; ctx.strokeStyle = "#7a2c3b"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(590, 495); ctx.lineTo(688, 375); ctx.lineTo(786, 495); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fffdf6";
        ctx.beginPath(); ctx.moveTo(648, 495); ctx.lineTo(688, 375); ctx.lineTo(728, 495); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else {
      // حديقة البداية بأشجار وزهور تتمايل
      drawTree(ctx, 145, 345, 1.1); drawTree(ctx, 1235, 340, 1.15);
      const sw = Math.sin(t * 2.2) * 3;
      drawFlower(ctx, 245 + sw, 650, "#ff7eb6", 1.25);
      drawFlower(ctx, 415 - sw, 690, "#ffd166", 1.15);
      drawFlower(ctx, 965 + sw, 675, "#b388eb", 1.2);
      drawFlower(ctx, 1145 - sw, 645, "#ff8a3d", 1.25);
    }

    // مطر ناعم متحرك في مشاهد المطر
    if (bg === "garden_rain") {
      ctx.strokeStyle = "rgba(95, 155, 210, 0.72)"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
      for (let i = 0; i < 34; i++) {
        const rx = ((i * 89 + t * -140) % (W + 100) + W + 100) % (W + 100) - 50;
        const ry = ((i * 137 + t * 440) % (H + 80)) - 40;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 10, ry + 26); ctx.stroke();
      }
    }
  }

  // ===================================================================
  //  رسم العناصر المتحركة الخاصة بالمقطع (Animated Story Props)
  // ===================================================================
  function drawProps(ctx, props, t, layer) {
    if (!props || !props.length) return;
    props.forEach((p) => {
      if (layer === "back") {
        if (p === "rainbow") {
          const cols = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#b197fc"];
          ctx.save(); ctx.globalAlpha = 0.68 + Math.sin(t * 2) * 0.08; ctx.lineCap = "round";
          cols.forEach((c, i) => {
            ctx.strokeStyle = c; ctx.lineWidth = 14;
            ctx.beginPath(); ctx.arc(W / 2, 430, 320 - i * 14, Math.PI, 0); ctx.stroke();
          });
          ctx.restore();
        } else if (p === "mirror") {
          ctx.save(); ctx.translate(945, 395);
          ctx.fillStyle = "#d9f3ff"; ctx.strokeStyle = "#b87a3d"; ctx.lineWidth = 14;
          ctx.beginPath(); ctx.ellipse(0, 0, 145, 185, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          const spr = SPRITES.felfel;
          if (spr && spr.complete) {
            ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 134, 174, 0, 0, Math.PI * 2); ctx.clip();
            ctx.scale(-1, 1); ctx.drawImage(spr, -80, -105 + Math.sin(t * 3) * 4, 160, 285); ctx.restore();
          }
          ctx.restore();
        } else if (p === "tea_door") {
          ctx.save(); ctx.fillStyle = "#c98544"; ctx.strokeStyle = "#6b4528"; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.roundRect(965, 225, 210, 315, [105, 105, 8, 8]); ctx.fill(); ctx.stroke();
          // بخار الشاي الدافئ
          ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 4; ctx.lineCap = "round";
          for (let i = 0; i < 3; i++) {
            const sy = 445 - ((t * 38 + i * 24) % 60);
            ctx.beginPath(); ctx.moveTo(790 + i * 14, sy); ctx.quadraticCurveTo(798 + i * 14, sy - 14, 788 + i * 14, sy - 26); ctx.stroke();
          }
          ctx.restore();
        } else if (p === "friendship_board") {
          ctx.save(); ctx.translate(W / 2, 420);
          ctx.fillStyle = "#d9a066"; ctx.strokeStyle = "#6b4528"; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.roundRect(-165, -110, 330, 210, 18); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#fffdf6"; ctx.fillRect(-130, -78, 110, 82); ctx.fillRect(15, -70, 115, 88);
          drawFlower(ctx, -75, -38, "#ff7eb6", 1.3);
          ctx.fillStyle = "#ff5c77"; ctx.font = "44px sans-serif"; ctx.fillText("💌", 50, -12);
          ctx.restore();
        } else if (p === "race_line") {
          ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 12; ctx.setLineDash([18, 16]);
          ctx.beginPath(); ctx.moveTo(1060, 445); ctx.lineTo(1060, 755); ctx.stroke();
          ctx.restore();
        }
        return;
      }

      // طبقة أمامية (Front Props)
      if (p === "butterflies") {
        for (let i = 0; i < 3; i++) {
          const bx = 260 + i * 380 + Math.sin(t * 1.6 + i * 2) * 70;
          const by = 220 + i * 60 + Math.cos(t * 2.4 + i) * 32;
          const flap = Math.abs(Math.sin(t * 12 + i)) * 0.7 + 0.3;
          ctx.save(); ctx.translate(bx, by); ctx.scale(1, flap);
          ctx.fillStyle = ["#ff9f43", "#ff7eb6", "#70d6ff"][i]; ctx.strokeStyle = "#6b4b32"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(-12, 0, 13, 9, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(12, 0, 13, 9, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      } else if (p === "ball_play") {
        const bx = 680 + Math.sin(t * 2.6) * 145;
        const by = 640 - Math.abs(Math.sin(t * 5.2)) * 135;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(t * 4);
        ctx.fillStyle = "#ff6b6b"; ctx.strokeStyle = "#6e2222"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, 22, -0.7, 0.7); ctx.stroke();
        ctx.restore();
      } else if (p === "ball_hold" || p === "ball_lost") {
        const bx = p === "ball_hold" ? 610 : 880 + Math.sin(t * 1.4) * 18;
        const by = p === "ball_hold" ? 575 : 665;
        ctx.save(); ctx.translate(bx, by);
        ctx.fillStyle = "#ff6b6b"; ctx.strokeStyle = "#6e2222"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p === "ladybug") {
        const lx = 688 + Math.sin(t * 0.9) * 35, ly = 648;
        ctx.save(); ctx.translate(lx, ly);
        ctx.fillStyle = "#e63946"; ctx.strokeStyle = "#2b1619"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#2b1619"; ctx.beginPath(); ctx.arc(-4, -3, 3, 0, Math.PI * 2); ctx.arc(5, 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p === "hearts") {
        for (let i = 0; i < 4; i++) {
          const hx = 520 + i * 115 + Math.sin(t * 2 + i) * 18;
          const hy = 290 - ((t * 42 + i * 65) % 140);
          ctx.save(); ctx.globalAlpha = 0.85; ctx.font = "38px sans-serif"; ctx.fillText(["💗", "💛", "💖", "❤️"][i], hx, hy); ctx.restore();
        }
      } else if (p === "sparkles") {
        for (let i = 0; i < 5; i++) {
          const sx = 320 + i * 180, sy = 210 + Math.sin(t * 3 + i) * 35;
          ctx.save(); ctx.globalAlpha = 0.45 + Math.abs(Math.sin(t * 3.5 + i)) * 0.55;
          ctx.font = "34px sans-serif"; ctx.fillText("✨", sx, sy); ctx.restore();
        }
      } else if (p === "sad_cloud") {
        drawCloud(ctx, 880 + Math.sin(t) * 14, 210, 0.95, true);
      } else if (p === "anger_sparks") {
        ctx.save(); ctx.font = "46px sans-serif"; ctx.fillText("💢", 380 + Math.sin(t * 14) * 5, 260); ctx.restore();
      } else if (p === "question_heart") {
        ctx.save(); ctx.font = "54px sans-serif"; ctx.fillText("💭", 660, 235 + Math.sin(t * 3) * 10); ctx.restore();
      } else if (p === "banana_thought") {
        ctx.save(); ctx.translate(690, 200 + Math.sin(t * 2.5) * 8);
        ctx.fillStyle = "#fffdf8"; ctx.strokeStyle = "#85582e"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(0, 0, 120, 68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = "44px sans-serif"; ctx.fillText("🍌🍌🐻", -68, 16);
        ctx.restore();
      } else if (p === "card_draw") {
        ctx.save(); ctx.translate(875, 495 + Math.sin(t * 2) * 5); ctx.rotate(-0.06);
        ctx.fillStyle = "#fffdf6"; ctx.strokeStyle = "#ff8a3d"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.roundRect(-130, -90, 260, 180, 18); ctx.fill(); ctx.stroke();
        drawFlower(ctx, -45, 0, "#ff7eb6", 1.5);
        ctx.font = "54px sans-serif"; ctx.fillText("💌", 22, 18);
        ctx.restore();
      } else if (p === "card_fly") {
        const fx = 900 - ((t * 145) % 440), fy = 330 + Math.sin(t * 6) * 28;
        ctx.save(); ctx.font = "46px sans-serif"; ctx.fillText("🦋💌", fx, fy); ctx.restore();
      } else if (p === "gift_box") {
        ctx.save(); ctx.translate(700, 490 + Math.sin(t * 3) * 10);
        ctx.fillStyle = "#ff758f"; ctx.strokeStyle = "#7a2c3b"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.roundRect(-62, -52, 124, 104, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffd154"; ctx.fillRect(-14, -52, 28, 104); ctx.fillRect(-62, -14, 124, 28);
        ctx.font = "44px sans-serif"; ctx.fillText("🌻", -22, -60);
        ctx.restore();
      } else if (p === "talking_flower_center" || p === "talking_flower_left" || p === "talking_flower_right") {
        const fx = p === "talking_flower_left" ? 595 : p === "talking_flower_right" ? 780 : 688;
        const fy = 430 + Math.sin(t * 4) * 10;
        ctx.save(); ctx.font = "54px sans-serif"; ctx.fillText("🌸", fx - 27, fy); ctx.restore();
      } else if (p === "hide_rocks") {
        ctx.save(); ctx.fillStyle = "#b7c2cc"; ctx.strokeStyle = "#6c7885"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(935, 675, 105, 52, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        drawFlower(ctx, 875, 660, "#ff7eb6", 1.3); drawFlower(ctx, 995, 655, "#ffd166", 1.3);
        ctx.restore();
      } else if (p === "treasure_key" || p === "treasure_key_got") {
        const ky = p === "treasure_key_got" ? 410 + Math.sin(t * 4) * 10 : 210 + Math.sin(t * 3) * 8;
        ctx.save(); ctx.font = "58px sans-serif"; ctx.fillText("🔑", 660, ky); ctx.restore();
      } else if (p === "glow_pebbles") {
        for (let i = 0; i < 6; i++) {
          ctx.save(); ctx.globalAlpha = 0.5 + Math.abs(Math.sin(t * 4 + i)) * 0.5;
          ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(430 + i * 95, 695 + (i % 2) * 18, 11, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      } else if (p === "treasure_chest") {
        ctx.save(); ctx.translate(W / 2, 600);
        // شعاع ذهبي يخرج من الصندوق!
        const g = ctx.createRadialGradient(0, -40, 10, 0, -40, 180);
        g.addColorStop(0, "rgba(255,232,110,0.85)"); g.addColorStop(1, "rgba(255,232,110,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -40, 180, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c98544"; ctx.strokeStyle = "#6b4528"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.roundRect(-95, -45, 190, 105, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffd154"; ctx.fillRect(-95, -8, 190, 20);
        ctx.font = "44px sans-serif"; ctx.fillText("⭐✨⭐", -68, -68 + Math.sin(t * 4) * 8);
        ctx.restore();
      } else if (p === "confetti_live") {
        const cols = ["#ff6b6b", "#ffd166", "#4dabf7", "#69db7c", "#b197fc"];
        for (let i = 0; i < 24; i++) {
          const cx = (i * 63 + Math.sin(t * 2 + i) * 30) % W;
          const cy = ((i * 71 + t * 130) % (H + 40)) - 20;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 3 + i);
          ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-7, -4, 14, 8); ctx.restore();
        }
      }
    });
  }

  // ===================================================================
  //  رسم الشخصية الكرتونية مع تحريك الفم الحقيقي + العيون + الحواجب + الدموع!
  // ===================================================================
  function drawCharacter(ctx, name, st, t, isSpeaking, mouthLvl) {
    const rig = RIG[name], img = SPRITES[name];
    if (!rig || !img || !img.complete) return;

    const scale = st.s || 1;
    const h = rig.hBase * scale;
    const w = h * rig.ar;

    // حركة الجسم الحية (تنفس، نط، تمايل أثناء الكلام، مشي)
    let bobY = Math.sin(t * 3.1 + st.x * 0.01) * 3.5;
    let rot = Math.sin(t * 2.2 + st.x * 0.01) * 0.014;
    let scaleY = 1 + Math.sin(t * 3.1) * 0.012;
    if (st.act === "hop") {
      bobY = -Math.abs(Math.sin(t * 5.2 + st.x * 0.01)) * 28;
      rot = Math.sin(t * 5.2) * 0.045;
    } else if (st.act === "walkaway" || st.act === "walkin") {
      bobY = -Math.abs(Math.sin(t * 6.0)) * 10;
      rot = Math.sin(t * 6.0) * 0.04;
    }
    if (isSpeaking) {
      bobY -= mouthLvl.open * 7;
      rot += Math.sin(t * 9) * 0.028 * (0.4 + mouthLvl.open);
    }

    // ظل ناعم تحت القدمين
    ctx.save();
    ctx.fillStyle = "rgba(75,55,30,0.22)";
    ctx.beginPath(); ctx.ellipse(st.x, st.y - 6, w * 0.38, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(st.x, st.y + bobY);
    if (st.flip) ctx.scale(-1, 1);
    ctx.rotate(rot);
    ctx.scale(1, scaleY);

    // رسم الجسم المائي بدون الفم الأصلي
    const left = -w / 2, top = -h;
    ctx.drawImage(img, left, top, w, h);

    // رمش العيون الطبيعي كل ~3.4 ثانية (مع إمكانية إغماض سعيد عند الضحك)
    const blinkCycle = (t + (name.charCodeAt(0) % 5) * 0.7) % 3.6;
    const blinking = blinkCycle > 3.44;
    const emo = st.emo || "happy";

    if (blinking || emo === "laugh") {
      rig.eyes.forEach(([ex, ey, er]) => {
        const cx = left + ex * w, cy = top + ey * h, r = er * w;
        ctx.fillStyle = rig.skin;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rig.ink; ctx.lineWidth = Math.max(2.5, w * 0.015); ctx.lineCap = "round";
        ctx.beginPath();
        if (emo === "laugh") ctx.arc(cx, cy + r * 0.25, r * 0.8, Math.PI * 1.12, Math.PI * 1.88);
        else { ctx.moveTo(cx - r * 0.85, cy + 2); ctx.quadraticCurveTo(cx, cy + r * 0.5, cx + r * 0.85, cy + 2); }
        ctx.stroke();
      });
    }

    // حواجب متحركة معبّرة للمشاعر!
    if (emo === "angry" || emo === "sad" || emo === "cry" || emo === "worried" || emo === "surprised") {
      ctx.strokeStyle = rig.ink; ctx.lineWidth = Math.max(3, w * 0.017); ctx.lineCap = "round";
      rig.brows.forEach(([bx, by], idx) => {
        const cx = left + bx * w, cy = top + by * h, bw = w * 0.075;
        const dir = idx === 0 ? 1 : -1;
        ctx.beginPath();
        if (emo === "angry") {
          ctx.moveTo(cx - bw * dir, cy - 5); ctx.lineTo(cx + bw * dir, cy + 10);
        } else if (emo === "sad" || emo === "cry" || emo === "worried") {
          ctx.moveTo(cx - bw * dir, cy + 7); ctx.lineTo(cx + bw * dir, cy - 6);
        } else if (emo === "surprised") {
          ctx.arc(cx, cy - 4, bw * 0.85, Math.PI * 1.15, Math.PI * 1.85);
        }
        ctx.stroke();
      });
    }

    // دموع متحركة لامعة في مشاهد الحزن والبكاء!
    if (emo === "cry" || emo === "sad") {
      rig.eyes.forEach(([ex, ey, er], idx) => {
        const cx = left + ex * w, cy = top + ey * h + er * w * 1.05;
        const drop = ((t * 55 + idx * 18) % 36);
        ctx.fillStyle = "rgba(88, 184, 229, 0.9)";
        ctx.beginPath(); ctx.ellipse(cx, cy + drop, 4.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      });
    }

    // ===== رسم الفم المتحرك (REAL AUDIO-DRIVEN LIP-SYNC!) =====
    const [mx, my, mwNorm] = rig.mouth;
    const cx = left + mx * w, cy = top + my * h, mw = mwNorm * w;
    const open = isSpeaking ? mouthLvl.open : 0;
    ctx.strokeStyle = rig.ink; ctx.lineWidth = Math.max(2.6, w * 0.014); ctx.lineCap = "round"; ctx.lineJoin = "round";

    if (open > 0.08) {
      // فم متحرك أثناء الكلام — يتغير اتساعه وفتحته لحظياً مع الصوت!
      const rx = mw * (0.58 + (1 - mouthLvl.round) * 0.42);
      const ry = mw * (0.22 + open * 0.72);
      ctx.fillStyle = "#8c2c38";
      ctx.beginPath();
      if (emo === "sad" || emo === "cry" || emo === "angry") {
        ctx.ellipse(cx, cy + 2, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
      } else {
        ctx.moveTo(cx - rx, cy - ry * 0.15);
        ctx.quadraticCurveTo(cx, cy - ry * 0.35, cx + rx, cy - ry * 0.15);
        ctx.quadraticCurveTo(cx + rx * 0.9, cy + ry * 1.35, cx, cy + ry * 1.35);
        ctx.quadraticCurveTo(cx - rx * 0.9, cy + ry * 1.35, cx - rx, cy - ry * 0.15);
      }
      ctx.fill(); ctx.stroke();
      // لسان وردي لطيف جوه الفم
      if (ry > 5) {
        ctx.fillStyle = "#f28592";
        ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.72, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // فم ساكن معبّر حسب مشاعر الشخصية في هذه اللقطة!
      ctx.beginPath();
      if (emo === "sad" || emo === "cry" || emo === "worried") {
        ctx.moveTo(cx - mw * 0.75, cy + 7); ctx.quadraticCurveTo(cx, cy - 7, cx + mw * 0.75, cy + 7);
        ctx.stroke();
      } else if (emo === "angry") {
        ctx.moveTo(cx - mw * 0.75, cy + 5); ctx.quadraticCurveTo(cx, cy - 4, cx + mw * 0.75, cy + 5);
        ctx.stroke();
      } else if (emo === "surprised") {
        ctx.fillStyle = "#8c2c38";
        ctx.beginPath(); ctx.ellipse(cx, cy + 2, mw * 0.42, mw * 0.52, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (emo === "think") {
        ctx.moveTo(cx - mw * 0.55, cy + 2); ctx.quadraticCurveTo(cx + mw * 0.1, cy - 2, cx + mw * 0.6, cy + 3);
        ctx.stroke();
      } else {
        // ابتسامة دافئة لطيفة
        ctx.moveTo(cx - mw * 0.85, cy - 2); ctx.quadraticCurveTo(cx, cy + mw * 0.65, cx + mw * 0.85, cy - 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // ===================================================================
  //  محرّك الـ 60 FPS مع الانتقالات السلسة (Smooth Camera & Character Tween)
  // ===================================================================
  let canvas = null, ctx = null, rafId = null;
  let curShot = null, curCam = [0, 0, 1], curChars = {};
  let activeSpeaker = null, activeAudio = null, paused = false;
  let startTime = performance.now();

  function lerp(a, b, k) { return a + (b - a) * k; }

  function loop(now) {
    rafId = requestAnimationFrame(loop);
    if (!ctx || !curShot) return;
    const t = (now - startTime) / 1000;

    // انتقال سلس للكاميرا نحو هدف المقطع الحالي
    const tc = curShot.cam || [0, 0, 1];
    curCam[0] = lerp(curCam[0], tc[0], 0.08);
    curCam[1] = lerp(curCam[1], tc[1], 0.08);
    curCam[2] = lerp(curCam[2], tc[2], 0.08);

    // تحديث مواضع الشخصيات بسلاسة
    const targetChars = curShot.chars || {};
    Object.keys(targetChars).forEach((k) => {
      const dst = targetChars[k];
      if (!curChars[k]) curChars[k] = { ...dst };
      else {
        curChars[k].x = lerp(curChars[k].x, dst.x, 0.1);
        curChars[k].y = lerp(curChars[k].y, dst.y, 0.1);
        curChars[k].s = lerp(curChars[k].s || 1, dst.s || 1, 0.1);
        curChars[k].emo = dst.emo;
        curChars[k].act = dst.act;
        curChars[k].flip = dst.flip;
      }
    });
    Object.keys(curChars).forEach((k) => { if (!targetChars[k]) delete curChars[k]; });

    // قراءة مستوى الصوت اللحظي لتحريك الفم!
    const isSpeakingNow = !paused && activeSpeaker && activeAudio && !activeAudio.paused && !activeAudio.ended;
    const mouthLvl = sampleMouthLevel(t, isSpeakingNow, activeAudio);

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    // تطبيق الكاميرا السينمائية
    ctx.translate(W / 2, H / 2);
    ctx.scale(curCam[2], curCam[2]);
    ctx.translate(-W / 2 - curCam[0], -H / 2 - curCam[1]);

    drawBackground(ctx, curShot.bg, t);
    drawProps(ctx, curShot.props, t, "back");

    // رسم الشخصيات (مرتبة حسب Y)
    Object.keys(curChars)
      .sort((a, b) => curChars[a].y - curChars[b].y)
      .forEach((name) => {
        const speakingThis = isSpeakingNow && (activeSpeaker === name || activeSpeaker === "all");
        drawCharacter(ctx, name, curChars[name], t, speakingThis, mouthLvl);
      });

    drawProps(ctx, curShot.props, t, "front");
    ctx.restore();

    // إطار فينييت دافئ
    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, W * 0.72);
    vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(110,70,30,0.16)");
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

    // تحديث شريط الفيديو (Timeline Progress) إن وُجد
    const bar = document.getElementById("vidProgress");
    if (bar && activeAudio && activeAudio.duration) {
      bar.style.width = `${Math.min(100, (activeAudio.currentTime / activeAudio.duration) * 100)}%`;
    }
  }

  window.CartoonStage = {
    mount(canvasEl) {
      canvas = canvasEl;
      if (!canvas) return;
      canvas.width = W; canvas.height = H;
      ctx = canvas.getContext("2d");
      if (!rafId) rafId = requestAnimationFrame(loop);
    },
    setLine(sceneId, lineIdx, scene, who, text, audioEl, audioCtx) {
      const key = `${sceneId}_${lineIdx}`;
      const shot = CUSTOM_SHOTS[key] || buildAutoShot(sceneId, lineIdx, scene, who, text);
      if (!curShot || curShot.bg !== shot.bg) {
        // عند تغير المكان ننتقل فوراً للشخصيات الجديدة بدون سحب غريب
        curChars = {};
        curCam = [...(shot.cam || [0, 0, 1])];
      }
      curShot = shot;
      activeSpeaker = who;
      activeAudio = audioEl;
      paused = false;
      if (audioEl && audioCtx) attachAudioForLipSync(audioEl, audioCtx);
    },
    setIdle() {
      activeSpeaker = null;
    },
    setPaused(p) { paused = p; }
  };
})();
