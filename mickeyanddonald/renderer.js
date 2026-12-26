class DualScreenRenderer {
  constructor(topCanvas, bottomCanvas) {
    this.topCanvas = topCanvas;
    this.bottomCanvas = bottomCanvas;
    this.topCtx = topCanvas.getContext("2d");
    this.bottomCtx = bottomCanvas.getContext("2d");
    this.logicalW = 360;
    this.logicalH = 220;

    // Building geometry shared across screens
    this.colX = [148, 206, 264];
    this.topRowY = [174, 136, 98]; // rows 3, 4, 5
    this.botRowY = [140, 102, 64]; // rows 0, 1, 2

    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [this.topCanvas, this.bottomCanvas].forEach((canvas) => {
      canvas.width = this.logicalW * dpr;
      canvas.height = this.logicalH * dpr;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }

  render(state) {
    this.renderTop(state);
    this.renderBottom(state);
  }

  drawLcdBackground(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.logicalH);
    grad.addColorStop(0, "#c2ccb2");
    grad.addColorStop(0.5, "#b7c1a7");
    grad.addColorStop(1, "#aab599");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    // Subtle LCD glass edge shadow
    ctx.strokeStyle = "rgba(30, 40, 28, 0.2)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, this.logicalW - 2, this.logicalH - 2);
  }

  // Printed color overlay for Top Screen
  drawTopOverlay(ctx) {
    // Brick building upper half
    const bX = 114;
    const bY = 74;
    const bW = 196;
    const bH = 146;

    ctx.fillStyle = "#b55d3d";
    ctx.fillRect(bX, bY, bW, bH);

    // Subtle brick lines
    ctx.strokeStyle = "rgba(85, 34, 18, 0.45)";
    ctx.lineWidth = 1;
    for (let y = bY + 10; y < bY + bH; y += 12) {
      ctx.beginPath();
      ctx.moveTo(bX, y);
      ctx.lineTo(bX + bW, y);
      ctx.stroke();
    }

    // Roofline / parapet
    ctx.fillStyle = "#912f23";
    ctx.fillRect(bX - 8, bY - 8, bW + 16, 10);
    ctx.fillStyle = "#6e1f16";
    ctx.fillRect(bX - 10, bY - 10, bW + 20, 3);

    // 3x3 Upper Windows
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = this.colX[c] - 18;
        const wy = this.topRowY[r] - 15;
        ctx.fillStyle = "#c9cfb9";
        ctx.fillRect(wx, wy, 36, 26);
        ctx.strokeStyle = "#5c2f1f";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 36, 26);
        ctx.fillStyle = "#6f3c26";
        ctx.fillRect(wx - 2, wy + 24, 40, 4);
      }
    }

    // Blue upper ladder (left of building)
    ctx.strokeStyle = "#2b6eb5";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(86, 220);
    ctx.lineTo(108, 72);
    ctx.moveTo(100, 220);
    ctx.lineTo(122, 72);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let t = 0.1; t <= 0.92; t += 0.16) {
      const x1 = 86 + (108 - 86) * t;
      const x2 = 100 + (122 - 100) * t;
      const y = 220 + (72 - 220) * t;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    }

    // Printed arched hose path on left
    ctx.strokeStyle = "#484e45";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(46, 220);
    ctx.quadraticCurveTo(44, 118, 96, 86);
    ctx.stroke();

    // Upper patch band (colored collar on hose)
    ctx.strokeStyle = "#d49b35";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(57, 134);
    ctx.lineTo(66, 120);
    ctx.stroke();

    // Right-side miss bracket line
    ctx.strokeStyle = "#2d332c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(318, 68);
    ctx.lineTo(352, 68);
    ctx.stroke();
  }

  // Printed color overlay for Bottom Screen
  drawBottomOverlay(ctx) {
    // Ground pavement
    ctx.fillStyle = "#8d9684";
    ctx.fillRect(0, 198, this.logicalW, 22);
    ctx.strokeStyle = "#52584d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 198);
    ctx.lineTo(this.logicalW, 198);
    ctx.stroke();

    // Brick building lower half
    const bX = 114;
    const bY = 0;
    const bW = 196;
    const bH = 198;

    ctx.fillStyle = "#b55d3d";
    ctx.fillRect(bX, bY, bW, bH);

    ctx.strokeStyle = "rgba(85, 34, 18, 0.45)";
    ctx.lineWidth = 1;
    for (let y = 12; y < bH; y += 12) {
      ctx.beginPath();
      ctx.moveTo(bX, y);
      ctx.lineTo(bX + bW, y);
      ctx.stroke();
    }

    // 3x3 Lower Windows
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = this.colX[c] - 18;
        const wy = this.botRowY[r] - 15;
        ctx.fillStyle = "#c9cfb9";
        ctx.fillRect(wx, wy, 36, 26);
        ctx.strokeStyle = "#5c2f1f";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 36, 26);
        ctx.fillStyle = "#6f3c26";
        ctx.fillRect(wx - 2, wy + 24, 40, 4);
      }
    }

    // Blue lower ladder
    ctx.strokeStyle = "#2b6eb5";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(64, 196);
    ctx.lineTo(86, 0);
    ctx.moveTo(78, 196);
    ctx.lineTo(100, 0);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let t = 0.1; t <= 0.92; t += 0.15) {
      const x1 = 64 + (86 - 64) * t;
      const x2 = 78 + (100 - 78) * t;
      const y = 196 * (1 - t);
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
    }

    // Printed lower hose from fire truck up to top screen
    ctx.strokeStyle = "#484e45";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(82, 174);
    ctx.quadraticCurveTo(46, 172, 46, 125);
    ctx.lineTo(46, 0);
    ctx.stroke();

    // Lower patch band
    ctx.strokeStyle = "#d49b35";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(46, 102);
    ctx.lineTo(46, 86);
    ctx.stroke();

    // Red Fire Engine at bottom
    ctx.fillStyle = "#bf2626";
    ctx.beginPath();
    ctx.roundRect(74, 152, 196, 38, 6);
    ctx.fill();
    ctx.strokeStyle = "#691212";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cab & Windshield
    ctx.fillStyle = "#c9cfb9";
    ctx.fillRect(210, 134, 42, 22);
    ctx.strokeStyle = "#691212";
    ctx.strokeRect(210, 134, 42, 22);
    ctx.fillStyle = "#bf2626";
    ctx.fillRect(204, 130, 50, 6);

    // Wheels
    [114, 240].forEach((wx) => {
      ctx.fillStyle = "#2b2f2c";
      ctx.beginPath();
      ctx.arc(wx, 192, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8ccb8";
      ctx.beginPath();
      ctx.arc(wx, 192, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Green step stool on right
    ctx.strokeStyle = "#2b8a3e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(318, 172);
    ctx.lineTo(342, 172);
    ctx.moveTo(322, 172);
    ctx.lineTo(316, 198);
    ctx.moveTo(338, 172);
    ctx.lineTo(344, 198);
    ctx.moveTo(320, 185);
    ctx.lineTo(340, 185);
    ctx.stroke();
  }

  // Helper to draw LCD segments with ghost or active styling
  withLcdStyle(ctx, active, drawFn) {
    ctx.save();
    if (active) {
      ctx.fillStyle = "#1b211a";
      ctx.strokeStyle = "#1b211a";
      ctx.shadowColor = "rgba(35, 45, 32, 0.25)";
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
    } else {
      ctx.fillStyle = "rgba(29, 36, 27, 0.065)";
      ctx.strokeStyle = "rgba(29, 36, 27, 0.065)";
    }
    drawFn();
    ctx.restore();
  }

  // 7-segment digit renderer
  drawSevenSegDigit(ctx, x, y, w, h, char, active) {
    const segMap = {
      "0": [1, 1, 1, 1, 1, 1, 0],
      "1": [0, 1, 1, 0, 0, 0, 0],
      "2": [1, 1, 0, 1, 1, 0, 1],
      "3": [1, 1, 1, 1, 0, 0, 1],
      "4": [0, 1, 1, 0, 0, 1, 1],
      "5": [1, 0, 1, 1, 0, 1, 1],
      "6": [1, 0, 1, 1, 1, 1, 1],
      "7": [1, 1, 1, 0, 0, 0, 0],
      "8": [1, 1, 1, 1, 1, 1, 1],
      "9": [1, 1, 1, 1, 0, 1, 1],
      " ": [0, 0, 0, 0, 0, 0, 0],
    };
    const bits = segMap[char] || segMap[" "];
    const t = Math.max(2, w * 0.18);
    const halfH = h / 2;

    const segRects = [
      [x + t, y, w - 2 * t, t], // a
      [x + w - t, y + t * 0.5, t, halfH - t], // b
      [x + w - t, y + halfH + t * 0.5, t, halfH - t], // c
      [x + t, y + h - t, w - 2 * t, t], // d
      [x, y + halfH + t * 0.5, t, halfH - t], // e
      [x, y + t * 0.5, t, halfH - t], // f
      [x + t, y + halfH - t * 0.5, w - 2 * t, t], // g
    ];

    segRects.forEach((r, idx) => {
      const on = active && bits[idx] === 1;
      this.withLcdStyle(ctx, on, () => {
        ctx.fillRect(r[0], r[1], r[2], r[3]);
      });
    });
  }

  drawReadout(ctx, state) {
    let text = "   0";
    let showColon = false;
    let ampm = null;

    if (state.mode === "TIME") {
      const now = new Date();
      let h = now.getHours();
      ampm = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      const m = String(now.getMinutes()).padStart(2, "0");
      text = String(h).padStart(2, " ") + m;
      showColon = now.getSeconds() % 2 === 0;
    } else if (state.mode === "HIGH_SCORE_PREVIEW") {
      text = String(Math.min(9999, state.previewScore)).padStart(4, " ");
    } else {
      text = String(Math.min(9999, state.score)).padStart(4, " ");
    }

    // AM / PM labels
    ctx.save();
    ctx.font = "bold 9px monospace";
    this.withLcdStyle(ctx, ampm === "AM", () => ctx.fillText("AM", 12, 22));
    this.withLcdStyle(ctx, ampm === "PM", () => ctx.fillText("PM", 12, 34));

    // 4-digit 7-seg
    const startX = 34;
    const y = 14;
    const dw = 15;
    const dh = 26;
    const gap = 5;

    for (let i = 0; i < 4; i++) {
      const offset = i >= 2 ? 6 : 0;
      const dx = startX + i * (dw + gap) + offset;
      const showDigits = state.flashScore ? state.blinkOn : true;
      this.drawSevenSegDigit(ctx, dx, y, dw, dh, text[i], showDigits);
    }

    // Colon dots for clock
    this.withLcdStyle(ctx, showColon, () => {
      ctx.fillRect(startX + 2 * (dw + gap) - 1, y + 7, 3, 3);
      ctx.fillRect(startX + 2 * (dw + gap) - 1, y + 16, 3, 3);
    });

    // Mode & Chance tags
    ctx.font = "bold 9px sans-serif";
    this.withLcdStyle(ctx, state.difficulty === "A" && state.mode !== "TIME", () => {
      ctx.fillText("GAME A", 14, 52);
    });
    this.withLcdStyle(ctx, state.difficulty === "B" && state.mode !== "TIME", () => {
      ctx.fillText("GAME B", 58, 52);
    });
    this.withLcdStyle(ctx, state.chanceTime && state.blinkOn, () => {
      ctx.fillText("CHANCE", 104, 52);
    });

    // 3 Miss icons on top-right
    ctx.font = "bold 9px sans-serif";
    this.withLcdStyle(ctx, state.misses > 0, () => ctx.fillText("MISS", 316, 18));
    for (let m = 0; m < 3; m++) {
      const mx = 318 + m * 12;
      const my = 26;
      const on = m < state.misses;
      this.withLcdStyle(ctx, on, () => {
        ctx.beginPath();
        ctx.arc(mx + 4, my + 4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(mx + 1, my + 9, 6, 6);
      });
    }
    ctx.restore();
  }

  drawFlame(ctx, cx, cy, active, phase) {
    this.withLcdStyle(ctx, active, () => {
      const sway = phase ? 1.5 : -1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 13);
      ctx.quadraticCurveTo(cx + 9 + sway, cy - 4, cx + 6, cy + 8);
      ctx.quadraticCurveTo(cx, cy + 12, cx - 6, cy + 8);
      ctx.quadraticCurveTo(cx - 9 + sway, cy - 4, cx, cy - 13);
      ctx.fill();

      if (active) {
        ctx.fillStyle = "#b7c1a7";
        ctx.beginPath();
        ctx.arc(cx, cy + 3, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  drawRoofFirefighter(ctx, col, active, spraying, singed) {
    const cx = this.colX[col];
    const cy = 46;
    this.withLcdStyle(ctx, active, () => {
      const jump = singed ? -9 : 0;
      // Helmet & bear ears
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 12 + jump, 3, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 12 + jump, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy - 7 + jump, 7, 0, Math.PI * 2);
      ctx.fill();
      // Helmet brim
      ctx.fillRect(cx - 9, cy - 9 + jump, 18, 3);

      // Torso
      ctx.fillRect(cx - 6, cy + jump, 12, 13);
      // Legs
      ctx.fillRect(cx - 6, cy + 13 + jump, 4, 7);
      ctx.fillRect(cx + 2, cy + 13 + jump, 4, 7);

      // Arms & Nozzle
      if (spraying && !singed) {
        ctx.fillRect(cx - 12, cy + 2, 7, 4);
        ctx.fillRect(cx - 14, cy + 5, 5, 6);
      } else {
        ctx.fillRect(cx - 10, cy - 2 + jump, 5, 4);
        ctx.fillRect(cx + 6, cy - 2 + jump, 5, 4);
      }
    });
  }

  drawWaterStream(ctx, col, active, phase) {
    const cx = this.colX[col] - 11;
    this.withLcdStyle(ctx, active, () => {
      for (let i = 0; i < 6; i++) {
        const y = 62 + i * 25 + (phase ? 4 : 0);
        if (y < 214) {
          ctx.fillRect(cx, y, 4, 13);
          ctx.fillRect(cx + 5, y + 6, 3, 9);
        }
      }
    });
  }

  drawLadderMechanic(ctx, pos, active) {
    // pos 2 is on top screen, pos 0 and 1 are on bottom screen
    if (pos === 2) {
      const cx = 78;
      const cy = 96;
      this.withLcdStyle(ctx, active, () => {
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 9, cy - 12, 18, 3);
        ctx.fillRect(cx - 6, cy - 3, 12, 14);
        // Reaching left toward upper patch
        ctx.fillRect(cx - 18, cy - 1, 12, 4);
        ctx.fillRect(cx - 5, cy + 11, 4, 8);
        ctx.fillRect(cx + 2, cy + 11, 4, 8);
      });
    } else if (pos === 1) {
      const cx = 64;
      const cy = 94;
      this.withLcdStyle(ctx, active, () => {
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 9, cy - 12, 18, 3);
        ctx.fillRect(cx - 6, cy - 3, 12, 14);
        ctx.fillRect(cx - 18, cy - 1, 12, 4);
        ctx.fillRect(cx - 5, cy + 11, 4, 8);
        ctx.fillRect(cx + 2, cy + 11, 4, 8);
      });
    } else if (pos === 0) {
      const cx = 92;
      const cy = 148;
      this.withLcdStyle(ctx, active, () => {
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 9, cy - 12, 18, 3);
        ctx.fillRect(cx - 6, cy - 3, 12, 14);
        // Pointing right toward pump operator
        ctx.fillRect(cx + 6, cy, 13, 4);
        ctx.fillRect(cx - 5, cy + 11, 4, 8);
        ctx.fillRect(cx + 2, cy + 11, 4, 8);
      });
    }
  }

  drawPumpOperator(ctx, slacking, pumpFrame) {
    const cx = 166;
    const cy = 142;

    // Active pumping pose
    this.withLcdStyle(ctx, !slacking, () => {
      const bob = pumpFrame ? -3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy - 8 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 8, cy - 1, 16, 13);
      // Pump handle
      ctx.fillRect(cx - 20, cy + 2 + bob, 14, 4);
    });

    // Reclined slacking pose
    this.withLcdStyle(ctx, slacking, () => {
      ctx.beginPath();
      ctx.arc(cx + 10, cy + 4, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 4, cy + 6, 16, 9);
      // Feet up
      ctx.fillRect(cx - 14, cy + 1, 10, 4);
      ctx.font = "bold 9px sans-serif";
      ctx.fillText("Zzz", cx + 16, cy - 4);
    });
  }

  drawHoseBulge(ctx, x, y, active) {
    this.withLcdStyle(ctx, active, () => {
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawLeakSpray(ctx, x, y, active, phase) {
    this.withLcdStyle(ctx, active, () => {
      const d = phase ? 3 : 0;
      ctx.fillRect(x - 12 - d, y - 3, 10, 3);
      ctx.fillRect(x - 18 - d, y + 1, 9, 3);
      ctx.fillRect(x - 14 - d, y + 5, 7, 3);
    });
  }

  renderTop(state) {
    const ctx = this.topCtx;
    this.drawLcdBackground(ctx);
    this.drawTopOverlay(ctx);
    this.drawReadout(ctx, state);

    const phase = state.animPhase;

    // Upper hose bulge nodes (3: lower-top, 4: mid-top, 5: upper patch, 6: roof nozzle)
    const upperNodes = [
      [46, 184],
      [48, 152],
      [60, 126],
      [84, 92],
    ];
    upperNodes.forEach((pt, idx) => {
      const nodeId = idx + 3;
      this.drawHoseBulge(ctx, pt[0], pt[1], state.bulges.includes(nodeId));
    });

    // Upper leak spray
    this.drawLeakSpray(ctx, 56, 126, state.upperLeak, phase);

    // Ladder mechanic pos 2
    this.drawLadderMechanic(ctx, 2, state.ladderPos === 2);

    // Roof firefighter at 3 columns
    const waterFlowing = !state.lowerLeak && !state.upperLeak && state.roofWaterPressure > 0;
    for (let c = 0; c < 3; c++) {
      const isHere = state.roofPos === c;
      const isSinged = isHere && state.missCol === c;
      this.drawRoofFirefighter(ctx, c, isHere, isHere && waterFlowing, isSinged);
      this.drawWaterStream(ctx, c, isHere && waterFlowing && state.mode === "PLAYING", phase);
    }

    // Upper window flames (rows 3, 4, 5)
    for (let r = 3; r <= 5; r++) {
      const ry = this.topRowY[r - 3];
      for (let c = 0; c < 3; c++) {
        this.drawFlame(ctx, this.colX[c], ry, state.flames[c][r], phase);
      }
    }

    // Roof-edge danger flame (miss indicator)
    for (let c = 0; c < 3; c++) {
      this.drawFlame(ctx, this.colX[c], 66, state.missCol === c, phase);
    }
  }

  renderBottom(state) {
    const ctx = this.bottomCtx;
    this.drawLcdBackground(ctx);
    this.drawBottomOverlay(ctx);

    const phase = state.animPhase;

    // Lower hose bulge nodes (0: truck, 1: low-mid, 2: lower patch)
    const lowerNodes = [
      [54, 162],
      [46, 128],
      [46, 94],
    ];
    lowerNodes.forEach((pt, idx) => {
      this.drawHoseBulge(ctx, pt[0], pt[1], state.bulges.includes(idx));
    });

    // Lower leak spray
    this.drawLeakSpray(ctx, 42, 94, state.lowerLeak, phase);

    // Ladder mechanic pos 0 & 1
    this.drawLadderMechanic(ctx, 0, state.ladderPos === 0);
    this.drawLadderMechanic(ctx, 1, state.ladderPos === 1);

    // Pump operator
    this.drawPumpOperator(ctx, state.pumperSlacking, phase);

    // Lower window flames (rows 0, 1, 2)
    for (let r = 0; r <= 2; r++) {
      const ry = this.botRowY[r];
      for (let c = 0; c < 3; c++) {
        this.drawFlame(ctx, this.colX[c], ry, state.flames[c][r], phase);
      }
    }

    // Ground ember spawn indicators
    for (let c = 0; c < 3; c++) {
      this.drawFlame(ctx, this.colX[c], 178, state.embers[c], phase);
    }
  }
}
