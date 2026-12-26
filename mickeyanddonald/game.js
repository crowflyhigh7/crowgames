class FireAndHoseGame {
  constructor() {
    this.sound = new SoundEngine();
    this.renderer = new DualScreenRenderer(
      document.getElementById("top-screen"),
      document.getElementById("bottom-screen")
    );

    this.highScores = {
      A: Number(localStorage.getItem("fh_highscore_A") || 0),
      B: Number(localStorage.getItem("fh_highscore_B") || 0),
    };

    this.state = this.createInitialState();
    this.timers = {
      fire: 0,
      water: 0,
      bulge: 0,
      spawnBulge: 0,
      anim: 0,
      slack: 0,
      phase: 0,
    };

    this.bindInputs();
    window.addEventListener("resize", () => this.renderer.resize());

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  createInitialState() {
    return {
      mode: "TIME", // TIME | HIGH_SCORE_PREVIEW | PLAYING | MISS_PAUSE | STAGE_CLEAR | GAME_OVER
      difficulty: "A",
      score: 0,
      previewScore: 0,
      misses: 0,
      chanceTime: false,
      nextBonusMilestone: 300,
      ladderPos: 0, // 0 = bottom (pump), 1 = middle (lower patch), 2 = top (upper patch)
      roofPos: 1, // 0, 1, 2
      flames: [
        [false, false, false, false, false, false],
        [false, false, false, false, false, false],
        [false, false, false, false, false, false],
      ],
      embers: [false, false, false],
      bulges: [], // nodes 0..6
      lowerLeak: false,
      upperLeak: false,
      pumperSlacking: false,
      roofWaterPressure: 2,
      missCol: -1,
      animPhase: false,
      blinkOn: true,
      flashScore: false,
      waveNumber: 1,
      waveRemainingToSpawn: 0,
    };
  }

  startHighScorePreview(diff) {
    this.sound.unlock();
    this.state = this.createInitialState();
    this.state.mode = "HIGH_SCORE_PREVIEW";
    this.state.difficulty = diff;
    this.state.previewScore = this.highScores[diff];
    this.timers.phase = 1.0;
    this.sound.tick();
  }

  beginGame(diff) {
    this.state = this.createInitialState();
    this.state.mode = "PLAYING";
    this.state.difficulty = diff;
    this.state.waveNumber = 1;
    this.setupWave(1);
    this.resetTimers();
  }

  setupWave(waveNum) {
    this.state.flames = [
      [false, false, false, false, false, false],
      [false, false, false, false, false, false],
      [false, false, false, false, false, false],
    ];
    this.state.embers = [true, false, true];
    // Seed initial flames
    this.state.flames[0][0] = true;
    this.state.flames[2][0] = true;
    if (waveNum >= 2 || this.state.difficulty === "B") {
      this.state.flames[1][1] = true;
    }
    this.state.waveRemainingToSpawn = 5 + waveNum * 2 + (this.state.difficulty === "B" ? 3 : 0);
  }

  resetTimers() {
    this.timers.fire = 0;
    this.timers.water = 0;
    this.timers.bulge = 0;
    this.timers.spawnBulge = 0;
    this.timers.slack = 0;
  }

  switchToTimeMode() {
    this.state = this.createInitialState();
    this.state.mode = "TIME";
    this.sound.tick();
  }

  moveLadder(delta) {
    if (this.state.mode !== "PLAYING") return;
    const next = Math.max(0, Math.min(2, this.state.ladderPos + delta));
    if (next !== this.state.ladderPos) {
      this.state.ladderPos = next;
      this.sound.move();

      if (next === 0) {
        this.state.pumperSlacking = false;
        this.timers.slack = 0;
      } else if (next === 1 && this.state.lowerLeak) {
        this.state.lowerLeak = false;
        this.sound.patchFix();
      } else if (next === 2 && this.state.upperLeak) {
        this.state.upperLeak = false;
        this.sound.patchFix();
      }
    }
  }

  moveRoof(delta) {
    if (this.state.mode !== "PLAYING") return;
    const next = Math.max(0, Math.min(2, this.state.roofPos + delta));
    if (next !== this.state.roofPos) {
      this.state.roofPos = next;
      this.sound.move();
    }
  }

  addScore(points) {
    const mult = this.state.chanceTime ? 2 : 1;
    this.state.score += points * mult;

    if (this.state.score > this.highScores[this.state.difficulty]) {
      this.highScores[this.state.difficulty] = this.state.score;
      localStorage.setItem(
        `fh_highscore_${this.state.difficulty}`,
        String(this.highScores[this.state.difficulty])
      );
    }

    if (this.state.score >= this.state.nextBonusMilestone) {
      this.state.nextBonusMilestone += 300;
      this.sound.bonus300();
      if (this.state.misses > 0) {
        this.state.misses = 0;
      } else {
        this.state.chanceTime = true;
      }
    }
  }

  stepWater() {
    if (this.state.lowerLeak || this.state.upperLeak || this.state.roofWaterPressure <= 0) {
      return;
    }

    const col = this.state.roofPos;
    const colFlames = this.state.flames[col];
    for (let r = 5; r >= 0; r--) {
      if (colFlames[r]) {
        colFlames[r] = false;
        this.addScore(1);
        this.sound.extinguish();
        this.checkWaveCleared();
        return;
      }
    }
  }

  checkWaveCleared() {
    if (this.state.waveRemainingToSpawn > 0) return;
    const anyLeft = this.state.flames.some((col) => col.some(Boolean));
    if (!anyLeft) {
      this.addScore(15);
      this.state.mode = "STAGE_CLEAR";
      this.state.flashScore = true;
      this.timers.phase = 1.6;
      this.sound.stageClear();
    }
  }

  stepFire() {
    let triggeredMissCol = -1;

    for (let c = 0; c < 3; c++) {
      // Check if top row 5 overflows onto roof
      if (this.state.flames[c][5]) {
        triggeredMissCol = c;
        break;
      }
    }

    if (triggeredMissCol !== -1) {
      this.triggerMiss(triggeredMissCol);
      return;
    }

    // Climb existing flames up by 1
    for (let c = 0; c < 3; c++) {
      for (let r = 5; r >= 1; r--) {
        this.state.flames[c][r] = this.state.flames[c][r - 1];
      }
      this.state.flames[c][0] = false;
    }

    // Spawn new flames from embers
    for (let c = 0; c < 3; c++) {
      if (this.state.embers[c] && this.state.waveRemainingToSpawn > 0) {
        this.state.flames[c][0] = true;
        this.state.waveRemainingToSpawn--;
        this.state.embers[c] = false;
      }
    }

    // Queue next embers
    if (this.state.waveRemainingToSpawn > 0) {
      const count = this.state.difficulty === "B" ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const rc = Math.floor(Math.random() * 3);
        this.state.embers[rc] = true;
      }
    }

    this.sound.tick();
  }

  triggerMiss(col) {
    this.state.misses += 1;
    this.state.chanceTime = false;
    this.state.missCol = col;
    this.state.mode = "MISS_PAUSE";
    this.timers.phase = 1.5;
    this.sound.miss();

    // Clear top threatening flames so player isn't double-hit immediately
    for (let c = 0; c < 3; c++) {
      this.state.flames[c][5] = false;
      this.state.flames[c][4] = false;
    }
  }

  stepBulges() {
    const nextBulges = [];
    for (const node of this.state.bulges) {
      const next = node + 1;
      if (next === 2) {
        // Lower patch check
        if (this.state.ladderPos !== 1 && Math.random() < (this.state.difficulty === "B" ? 0.65 : 0.45)) {
          this.state.lowerLeak = true;
          this.state.chanceTime = false;
          this.sound.leakBurst();
        } else {
          nextBulges.push(next);
        }
      } else if (next === 5) {
        // Upper patch check
        if (this.state.ladderPos !== 2 && Math.random() < (this.state.difficulty === "B" ? 0.65 : 0.45)) {
          this.state.upperLeak = true;
          this.state.chanceTime = false;
          this.sound.leakBurst();
        } else {
          nextBulges.push(next);
        }
      } else if (next <= 6) {
        nextBulges.push(next);
      } else {
        // Reached roof nozzle
        this.state.roofWaterPressure = Math.min(4, this.state.roofWaterPressure + 1);
      }
    }
    this.state.bulges = nextBulges;

    // Warn when a bulge is one step before a patch
    if (this.state.bulges.includes(1) || this.state.bulges.includes(4)) {
      this.sound.leakWarning();
    }
  }

  update(dt) {
    this.timers.anim += dt;
    if (this.timers.anim >= 0.25) {
      this.timers.anim = 0;
      this.state.animPhase = !this.state.animPhase;
      this.state.blinkOn = !this.state.blinkOn;
    }

    if (this.state.mode === "HIGH_SCORE_PREVIEW") {
      this.timers.phase -= dt;
      if (this.timers.phase <= 0) {
        this.beginGame(this.state.difficulty);
      }
      return;
    }

    if (this.state.mode === "MISS_PAUSE") {
      this.timers.phase -= dt;
      if (this.timers.phase <= 0) {
        this.state.missCol = -1;
        if (this.state.misses >= 3) {
          this.state.mode = "GAME_OVER";
          this.sound.gameOver();
        } else {
          this.state.mode = "PLAYING";
          this.resetTimers();
        }
      }
      return;
    }

    if (this.state.mode === "STAGE_CLEAR") {
      this.timers.phase -= dt;
      if (this.timers.phase <= 0) {
        this.state.flashScore = false;
        this.state.waveNumber += 1;
        this.state.mode = "PLAYING";
        this.setupWave(this.state.waveNumber);
        this.resetTimers();
      }
      return;
    }

    if (this.state.mode !== "PLAYING") return;

    // Pump slacking logic
    if (this.state.ladderPos !== 0) {
      this.timers.slack += dt;
      const slackThreshold = this.state.difficulty === "B" ? 2.4 : 3.5;
      if (this.timers.slack >= slackThreshold) {
        this.state.pumperSlacking = true;
      }
    } else {
      this.timers.slack = 0;
      this.state.pumperSlacking = false;
    }

    // Difficulty speed scaling
    const speedFactor = Math.max(0.55, 1 - Math.floor(this.state.score / 50) * 0.04);
    const baseFireInterval = (this.state.difficulty === "B" ? 1.1 : 1.55) * speedFactor;
    const waterInterval = this.state.pumperSlacking ? 0.95 : 0.36;
    const bulgeInterval = this.state.pumperSlacking ? 0.85 : 0.42;
    const spawnBulgeInterval = this.state.pumperSlacking ? 4.2 : 2.3;

    this.timers.fire += dt;
    if (this.timers.fire >= baseFireInterval) {
      this.timers.fire = 0;
      this.stepFire();
    }

    this.timers.water += dt;
    if (this.timers.water >= waterInterval) {
      this.timers.water = 0;
      this.stepWater();
    }

    this.timers.bulge += dt;
    if (this.timers.bulge >= bulgeInterval) {
      this.timers.bulge = 0;
      this.stepBulges();
    }

    this.timers.spawnBulge += dt;
    if (this.timers.spawnBulge >= spawnBulgeInterval) {
      this.timers.spawnBulge = 0;
      if (!this.state.bulges.includes(0)) {
        this.state.bulges.push(0);
      }
    }
  }

  loop(now) {
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt);
    this.renderer.render(this.state);
    requestAnimationFrame((t) => this.loop(t));
  }

  flashPressed(btnId) {
    const el = document.getElementById(btnId);
    if (!el) return;
    el.classList.add("pressed");
    setTimeout(() => el.classList.remove("pressed"), 130);
  }

  bindInputs() {
    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.flashPressed(id);
        fn();
      });
    };

    bindBtn("btn-ladder-up", () => this.moveLadder(1));
    bindBtn("btn-ladder-down", () => this.moveLadder(-1));
    bindBtn("btn-roof-left", () => this.moveRoof(-1));
    bindBtn("btn-roof-right", () => this.moveRoof(1));
    bindBtn("btn-game-a", () => this.startHighScorePreview("A"));
    bindBtn("btn-game-b", () => this.startHighScorePreview("B"));
    bindBtn("btn-time", () => this.switchToTimeMode());
    bindBtn("btn-sound", () => this.handleToggleMute());

    window.addEventListener("keydown", (e) => {
      if (e.target instanceof Element && e.target.closest("a")) return;
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (key === "w" || e.key === "ArrowUp") {
        e.preventDefault();
        this.flashPressed("btn-ladder-up");
        this.moveLadder(1);
      } else if (key === "s" || e.key === "ArrowDown") {
        e.preventDefault();
        this.flashPressed("btn-ladder-down");
        this.moveLadder(-1);
      } else if (key === "a" || e.key === "ArrowLeft") {
        e.preventDefault();
        this.flashPressed("btn-roof-left");
        this.moveRoof(-1);
      } else if (key === "d" || e.key === "ArrowRight") {
        e.preventDefault();
        this.flashPressed("btn-roof-right");
        this.moveRoof(1);
      } else if (key === "1") {
        this.flashPressed("btn-game-a");
        this.startHighScorePreview("A");
      } else if (key === "2") {
        this.flashPressed("btn-game-b");
        this.startHighScorePreview("B");
      } else if (key === "t") {
        this.flashPressed("btn-time");
        this.switchToTimeMode();
      } else if (key === "m") {
        this.flashPressed("btn-sound");
        this.handleToggleMute();
      }
    });
  }

  handleToggleMute() {
    const muted = this.sound.toggleMute();
    const btn = document.getElementById("btn-sound");
    const label = document.getElementById("sound-label");
    if (btn) btn.classList.toggle("muted", muted);
    if (label) {
      label.innerHTML = muted ? "MUTED <small>(M)</small>" : "SOUND <small>(M)</small>";
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.fireAndHoseGame = new FireAndHoseGame();
});
