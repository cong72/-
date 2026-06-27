(function () {
  "use strict";

  // ---------- 상수 ----------
  var STORAGE_KEY = "hippoWaterTracker";
  var DEFAULT_GOAL = 2000;
  var MIN_GOAL = 500;
  var MAX_GOAL = 6000;
  var GOAL_STEP = 100;

  // ---------- 상태 ----------
  var state = {
    date: todayKey(),
    goal: DEFAULT_GOAL,
    current: 0,
    history: [] // 추가한 양들의 기록 (되돌리기용)
  };

  // ---------- DOM ----------
  var el = {
    water: document.getElementById("water"),
    hippo: document.getElementById("hippo"),
    mouth: document.getElementById("mouth"),
    bubble: document.getElementById("bubble"),
    currentMl: document.getElementById("currentMl"),
    goalMl: document.getElementById("goalMl"),
    progressFill: document.getElementById("progressFill"),
    percentLabel: document.getElementById("percentLabel"),
    addButtons: document.getElementById("addButtons"),
    undoBtn: document.getElementById("undoBtn"),
    goalInput: document.getElementById("goalInput"),
    goalMinus: document.getElementById("goalMinus"),
    goalPlus: document.getElementById("goalPlus"),
    resetBtn: document.getElementById("resetBtn"),
    dateLabel: document.getElementById("dateLabel"),
    confetti: document.getElementById("confetti")
  };

  // 상태별 표정 데이터 (입 모양 path + 말풍선 문구 + 클래스)
  var MOODS = {
    thirsty: {
      cls: "thirsty",
      mouth: "M92 168 Q110 160 128 168", // 살짝 처진 입
      lines: ["목이 말라요…", "물 한 잔 어때요?", "조금 메말랐어요"]
    },
    normal: {
      cls: "",
      mouth: "M92 166 Q110 174 128 166", // 잔잔한 미소
      lines: ["좋아요, 계속 마셔요!", "이대로 가요~", "잘하고 있어요"]
    },
    happy: {
      cls: "happy",
      mouth: "M88 162 Q110 186 132 162", // 활짝 웃음
      lines: ["완전 행복해요!", "오늘 목표 달성! 🎉", "촉촉해서 신나요!"]
    }
  };

  var lastMoodCls = null;
  var reachedGoalShown = false;

  // ---------- 초기화 ----------
  load();
  bindEvents();
  render(false);

  // ---------- 이벤트 ----------
  function bindEvents() {
    el.addButtons.addEventListener("click", function (e) {
      var btn = e.target.closest(".add-btn");
      if (!btn) return;
      addWater(parseInt(btn.dataset.amount, 10));
    });

    el.undoBtn.addEventListener("click", undo);

    el.goalMinus.addEventListener("click", function () {
      setGoal(state.goal - GOAL_STEP);
    });
    el.goalPlus.addEventListener("click", function () {
      setGoal(state.goal + GOAL_STEP);
    });
    el.goalInput.addEventListener("change", function () {
      setGoal(parseInt(el.goalInput.value, 10));
    });

    el.resetBtn.addEventListener("click", function () {
      if (confirm("오늘 마신 물 기록을 모두 지울까요?")) {
        state.current = 0;
        state.history = [];
        reachedGoalShown = false;
        save();
        render(true);
      }
    });

    // 다른 날로 넘어갔는지 가끔 확인 (앱을 계속 열어둔 경우)
    window.addEventListener("focus", checkNewDay);
    setInterval(checkNewDay, 60 * 1000);
  }

  // ---------- 액션 ----------
  function addWater(amount) {
    if (!amount || amount <= 0) return;
    state.current += amount;
    state.history.push(amount);
    var wasBelow = !reachedGoalShown;
    save();
    render(true);
    // 목표 첫 달성 순간에만 축하
    if (wasBelow && state.current >= state.goal) {
      reachedGoalShown = true;
      celebrate();
    }
  }

  function undo() {
    if (state.history.length === 0) return;
    var last = state.history.pop();
    state.current = Math.max(0, state.current - last);
    if (state.current < state.goal) reachedGoalShown = false;
    save();
    render(true);
  }

  function setGoal(value) {
    if (isNaN(value)) value = DEFAULT_GOAL;
    value = Math.round(value / GOAL_STEP) * GOAL_STEP;
    value = Math.min(MAX_GOAL, Math.max(MIN_GOAL, value));
    state.goal = value;
    if (state.current < state.goal) reachedGoalShown = false;
    save();
    render(true);
  }

  // ---------- 렌더링 ----------
  function render(animate) {
    var pct = state.goal > 0 ? (state.current / state.goal) * 100 : 0;
    var clamped = Math.min(100, pct);

    el.currentMl.textContent = formatNumber(state.current);
    el.goalMl.textContent = formatNumber(state.goal);
    el.goalInput.value = state.goal;
    el.percentLabel.textContent = Math.round(pct) + "%";
    el.progressFill.style.width = clamped + "%";

    // 물탱크: 살짝 차오르는 느낌 (최소 6% 보이게). 0ml이면 물결까지 완전히 숨김
    el.water.style.height = (state.current > 0 ? Math.max(6, clamped) : 0) + "%";
    el.water.style.opacity = state.current > 0 ? "1" : "0";

    el.undoBtn.disabled = state.history.length === 0;

    updateMood(pct, animate);
  }

  function updateMood(pct, animate) {
    var mood;
    if (pct < 35) mood = MOODS.thirsty;
    else if (pct < 100) mood = MOODS.normal;
    else mood = MOODS.happy;

    // 하마 클래스 갱신
    el.hippo.classList.remove("thirsty", "happy");
    if (mood.cls) el.hippo.classList.add(mood.cls);

    // 입 모양
    el.mouth.setAttribute("d", mood.mouth);

    // 말풍선 문구 (상태가 바뀔 때만 새로 고름)
    if (mood.cls !== lastMoodCls) {
      el.bubble.textContent = pickLine(mood.lines);
      lastMoodCls = mood.cls;
      if (animate) pop(el.bubble);
    }
  }

  // ---------- 축하 효과 ----------
  function celebrate() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    var colors = ["#7cc6e8", "#4ca9e0", "#f7b8c2", "#ffd66b", "#9bc7dd", "#ffffff"];
    var count = 70;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var piece = document.createElement("span");
      piece.style.left = Math.random() * 100 + "vw";
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = (1.8 + Math.random() * 1.6) + "s";
      piece.style.animationDelay = Math.random() * 0.4 + "s";
      piece.style.transform = "scale(" + (0.6 + Math.random() * 0.8) + ")";
      frag.appendChild(piece);
    }
    el.confetti.appendChild(frag);
    pop(el.hippo);
    // 정리
    setTimeout(function () {
      el.confetti.innerHTML = "";
    }, 4200);
  }

  // ---------- 유틸 ----------
  function pop(node) {
    node.style.animation = "none";
    // 강제 리플로우로 애니메이션 재시작
    void node.offsetWidth;
    node.style.animation = "";
  }

  function pickLine(lines) {
    return lines[Math.floor(Math.random() * lines.length)];
  }

  function formatNumber(n) {
    return n.toLocaleString("ko-KR");
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function checkNewDay() {
    var today = todayKey();
    if (today !== state.date) {
      state.date = today;
      state.current = 0;
      state.history = [];
      reachedGoalShown = false;
      lastMoodCls = null;
      save();
      render(true);
      el.dateLabel.textContent = "새로운 하루! 다시 한 모금씩";
    }
  }

  // ---------- 저장 / 불러오기 ----------
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        date: state.date,
        goal: state.goal,
        current: state.current,
        history: state.history
      }));
    } catch (e) {
      // localStorage 사용 불가 시 조용히 무시 (앱은 계속 동작)
    }
  }

  function load() {
    var raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      raw = null;
    }
    if (!raw) return;

    try {
      var data = JSON.parse(raw);
      if (data && typeof data === "object") {
        if (typeof data.goal === "number") state.goal = data.goal;
        // 같은 날이면 진행상황 복원, 다른 날이면 리셋된 상태로 시작
        if (data.date === state.date) {
          state.current = typeof data.current === "number" ? data.current : 0;
          state.history = Array.isArray(data.history) ? data.history : [];
          if (state.current >= state.goal) reachedGoalShown = true;
        } else {
          state.current = 0;
          state.history = [];
        }
      }
    } catch (e) {
      // 손상된 데이터면 기본값으로 시작
    }
  }
})();
