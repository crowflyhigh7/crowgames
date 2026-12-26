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

    this.brickPalette = ["#b95f3f", "#a84f32", "#c46c49", "#9a462b"];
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
    grad.addColorStop(0, "#c3cdb3");
    grad.addColorStop(0.5, "#b7c1a7");
    grad.addColorStop(1, "#aab599");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    // Subtle LCD glass edge shadow
    ctx.strokeStyle = "rgba(30, 40, 28, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, this.logicalW - 2, this.logicalH - 2);
  }

  drawBrickWall(ctx, bX, bY, bW, bH) {
    // Mortar base
    ctx.fillStyle = "#7a3b25";
    ctx.fillRect(bX, bY, bW, bH);

    const brickH = 9;
    const brickW = 18;
    let rowIdx = 0;
    for (let y = bY; y < bY + bH; y += brickH) {
      const offset = rowIdx % 2 === 0 ? 0 : -brickW / 2;
      let colIdx = 0;
      for (let x = bX + offset; x < bX + bW; x += brickW) {
        const drawX = Math.max(bX + 1, x + 1);
        const drawRight = Math.min(bX + bW - 1, x + brickW - 1);
        const drawW = drawRight - drawX;
        const drawH = Math.min(brickH - 1.5, bY + bH - y - 1);
        if (drawW > 1 && drawH > 1) {
          const shadeIdx = (rowIdx * 5 + colIdx * 3) % this.brickPalette.length;
          ctx.fillStyle = this.brickPalette[shadeIdx];
          ctx.fillRect(drawX, y + 1, drawW, drawH);
        }
        colIdx++;
      }
      rowIdx++;
    }

    // Wall outer edge trim
    ctx.strokeStyle = "#4d2214";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bX, bY, bW, bH);
  }

  drawWindow(ctx, cx, cy) {
    const wx = cx - 18;
    const wy = cy - 15;
    const ww = 36;
    const wh = 26;

    // Stone lintel above window
    ctx.fillStyle = "#6c3723";
    ctx.fillRect(wx - 3, wy - 4, ww + 6, 4);

    // Recessed LCD-backing pane
    ctx.fillStyle = "#c9cfb9";
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle 4-pane muntin crossbars
    ctx.strokeStyle = "rgba(92, 47, 31, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, wy + 1);
    ctx.lineTo(cx, wy + wh - 1);
    ctx.moveTo(wx + 1, wy + wh / 2);
    ctx.lineTo(wx + ww - 1, wy + wh / 2);
    ctx.stroke();

    // Window outer frame
    ctx.strokeStyle = "#4d2518";
    ctx.lineWidth = 2;
    ctx.strokeRect(wx, wy, ww, wh);

    // Projecting sill + drop shadow
    ctx.fillStyle = "rgba(40, 18, 10, 0.35)";
    ctx.fillRect(wx - 2, wy + wh + 2, ww + 4, 2);
    ctx.fillStyle = "#8a4a2f";
    ctx.fillRect(wx - 3, wy + wh - 1, ww + 6, 4);
    ctx.strokeStyle = "#4d2518";
    ctx.lineWidth = 1;
    ctx.strokeRect(wx - 3, wy + wh - 1, ww + 6, 4);
  }

  drawDetailedLadder(ctx, x1Bottom, yBottom, x1Top, yTop, railSpacing, rungCount) {
    const x2Bottom = x1Bottom + railSpacing;
    const x2Top = x1Top + railSpacing;

    // Rungs with dark outline and rivet pins
    for (let i = 1; i <= rungCount; i++) {
      const t = i / (rungCount + 1);
      const rx1 = x1Bottom + (x1Top - x1Bottom) * t;
      const rx2 = x2Bottom + (x2Top - x2Bottom) * t;
      const ry = yBottom + (yTop - yBottom) * t;

      ctx.strokeStyle = "#163b63";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rx1, ry);
      ctx.lineTo(rx2, ry);
      ctx.stroke();

      ctx.strokeStyle = "#5aa0e6";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx1 + 1, ry - 0.5);
      ctx.lineTo(rx2 - 1, ry - 0.5);
      ctx.stroke();
    }

    // Two beveled 3D side rails
    [
      [x1Bottom, yBottom, x1Top, yTop],
      [x2Bottom, yBottom, x2Top, yTop],
    ].forEach(([bx, by, tx, ty]) => {
      ctx.strokeStyle = "#163b63";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = "#2b6eb5";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = "#7cb8f5";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx - 0.7, by);
      ctx.lineTo(tx - 0.7, ty);
      ctx.stroke();
    });
  }

  // Printed color overlay for Top Screen
  drawTopOverlay(ctx) {
    const bX = 114;
    const bY = 74;
    const bW = 196;
    const bH = 146;

    this.drawBrickWall(ctx, bX, bY, bW, bH);

    // Roof shadow & layered masonry cornice/parapet
    ctx.fillStyle = "rgba(40, 15, 10, 0.35)";
    ctx.fillRect(bX - 6, bY + 2, bW + 12, 4);

    ctx.fillStyle = "#912f23";
    ctx.fillRect(bX - 8, bY - 8, bW + 16, 10);
    ctx.fillStyle = "#6e1f16";
    ctx.fillRect(bX - 10, bY - 11, bW + 20, 4);
    ctx.strokeStyle = "#42110b";
    ctx.lineWidth = 1;
    ctx.strokeRect(bX - 10, bY - 11, bW + 20, 4);

    // Red metal fire-escape railing / balcony on left roof edge
    ctx.strokeStyle = "#9e1f1f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, bY - 2);
    ctx.lineTo(114, bY - 2);
    ctx.moveTo(96, bY - 16);
    ctx.lineTo(112, bY - 16);
    for (let rx = 96; rx <= 112; rx += 5) {
      ctx.moveTo(rx, bY - 16);
      ctx.lineTo(rx, bY - 2);
    }
    ctx.stroke();

    // 3x3 Upper Windows
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        this.drawWindow(ctx, this.colX[c], this.topRowY[r]);
      }
    }

    // Blue upper ladder
    this.drawDetailedLadder(ctx, 86, 220, 106, 72, 14, 7);

    // Printed arched hose path on left
    ctx.strokeStyle = "#2b302a";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(46, 220);
    ctx.quadraticCurveTo(44, 118, 98, 84);
    ctx.stroke();

    // Subtle hose highlight sheen
    ctx.strokeStyle = "#61695d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44.5, 220);
    ctx.quadraticCurveTo(42.5, 118, 97, 82.5);
    ctx.stroke();

    // Upper patch collar (ribbed tape/metal clamp band)
    ctx.save();
    ctx.translate(61, 127);
    ctx.rotate(-0.98);
    ctx.fillStyle = "#d9a238";
    ctx.fillRect(-9, -4.5, 18, 9);
    ctx.strokeStyle = "#6b470c";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-9, -4.5, 18, 9);
    ctx.beginPath();
    ctx.moveTo(-4, -4.5);
    ctx.lineTo(-4, 4.5);
    ctx.moveTo(4, -4.5);
    ctx.lineTo(4, 4.5);
    ctx.stroke();
    ctx.restore();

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
    // Flagstone / cobblestone pavement
    ctx.fillStyle = "#8a9481";
    ctx.fillRect(0, 196, this.logicalW, 24);
    ctx.strokeStyle = "#565d51";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 196);
    ctx.lineTo(this.logicalW, 196);
    for (let px = 14; px < this.logicalW; px += 28) {
      ctx.moveTo(px, 196);
      ctx.lineTo(px - 6, 220);
    }
    ctx.stroke();

    // Brick building lower half
    this.drawBrickWall(ctx, 114, 0, 196, 196);

    // 3x3 Lower Windows
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        this.drawWindow(ctx, this.colX[c], this.botRowY[r]);
      }
    }

    // Blue lower ladder
    this.drawDetailedLadder(ctx, 64, 196, 86, 0, 14, 9);

    // Printed lower hose from fire truck up to top screen
    ctx.strokeStyle = "#2b302a";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(84, 174);
    ctx.quadraticCurveTo(46, 172, 46, 125);
    ctx.lineTo(46, 0);
    ctx.stroke();

    ctx.strokeStyle = "#61695d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, 172.5);
    ctx.quadraticCurveTo(44.5, 170.5, 44.5, 125);
    ctx.lineTo(44.5, 0);
    ctx.stroke();

    // Lower patch collar (ribbed tape/metal clamp band)
    ctx.fillStyle = "#d9a238";
    ctx.fillRect(41.5, 85, 9, 18);
    ctx.strokeStyle = "#6b470c";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(41.5, 85, 9, 18);
    ctx.beginPath();
    ctx.moveTo(41.5, 90);
    ctx.lineTo(50.5, 90);
    ctx.moveTo(41.5, 98);
    ctx.lineTo(50.5, 98);
    ctx.stroke();

    // Detailed Vintage Open-Cab Red Fire Engine
    this.drawFireEngine(ctx);

    // Detailed 3D Green Step Stool on right
    this.drawStepStool(ctx);
  }

  drawFireEngine(ctx) {
    // Ground shadow
    ctx.fillStyle = "rgba(25, 30, 22, 0.3)";
    ctx.beginPath();
    ctx.ellipse(176, 204, 108, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear water pump manifold & pressure gauge
    ctx.fillStyle = "#8a9299";
    ctx.fillRect(72, 160, 18, 22);
    ctx.strokeStyle = "#343a40";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(72, 160, 18, 22);
    ctx.fillStyle = "#e8ece2";
    ctx.beginPath();
    ctx.arc(81, 167, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(81, 167);
    ctx.lineTo(83.5, 164.5);
    ctx.stroke();

    // Main red truck chassis + curved hood
    ctx.fillStyle = "#c42424";
    ctx.beginPath();
    ctx.moveTo(86, 152);
    ctx.lineTo(132, 152);
    ctx.lineTo(132, 164); // open-cab dip
    ctx.lineTo(205, 164);
    ctx.lineTo(212, 146); // hood cowl
    ctx.lineTo(266, 148);
    ctx.quadraticCurveTo(276, 150, 276, 162);
    ctx.lineTo(276, 188);
    ctx.lineTo(86, 188);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#661010";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Gold/yellow stripe & running board
    ctx.fillStyle = "#e8be4a";
    ctx.fillRect(90, 173, 184, 3);
    ctx.fillStyle = "#5b6168";
    ctx.fillRect(130, 185, 92, 4);

    // Angled windshield & steering wheel
    ctx.strokeStyle = "#c8d0d6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(208, 148);
    ctx.lineTo(199, 131);
    ctx.stroke();
    ctx.strokeStyle = "#2d3238";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(196, 156);
    ctx.lineTo(204, 148);
    ctx.stroke();

    // Brass hood bell / beacon
    ctx.fillStyle = "#e6b83c";
    ctx.beginPath();
    ctx.arc(238, 145, 4.5, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#7a580c";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Chrome radiator grille & headlight
    ctx.fillStyle = "#d0d6dc";
    ctx.fillRect(268, 153, 8, 24);
    ctx.strokeStyle = "#4c5258";
    ctx.strokeRect(268, 153, 8, 24);
    ctx.fillStyle = "#fff2a6";
    ctx.beginPath();
    ctx.arc(277, 158, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front & rear chrome bumpers
    ctx.fillStyle = "#dde2e6";
    ctx.fillRect(272, 182, 10, 6);
    ctx.strokeRect(272, 182, 10, 6);
    ctx.fillRect(78, 182, 10, 6);
    ctx.strokeRect(78, 182, 10, 6);

    // Wheel arches & detailed tires
    [114, 242].forEach((wx) => {
      ctx.fillStyle = "#4f1010";
      ctx.beginPath();
      ctx.arc(wx, 188, 19, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = "#222624";
      ctx.beginPath();
      ctx.arc(wx, 191, 15.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#adb3b8";
      ctx.beginPath();
      ctx.arc(wx, 191, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e3e7ea";
      ctx.beginPath();
      ctx.arc(wx, 191, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#3a3f45";
      ctx.beginPath();
      ctx.arc(wx, 191, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawStepStool(ctx) {
    ctx.strokeStyle = "#195c28";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(322, 173);
    ctx.lineTo(316, 198);
    ctx.moveTo(340, 173);
    ctx.lineTo(346, 198);
    ctx.moveTo(320, 186);
    ctx.lineTo(342, 186);
    ctx.stroke();

    // Top step plate
    ctx.fillStyle = "#2f9e44";
    ctx.fillRect(317, 170, 28, 5);
    ctx.strokeStyle = "#195c28";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(317, 170, 28, 5);
  }

  // Helper to draw LCD segments with ghost or active styling
  withLcdStyle(ctx, active, drawFn) {
    ctx.save();
    if (active) {
      ctx.fillStyle = "#1b211a";
      ctx.strokeStyle = "#1b211a";
      ctx.shadowColor = "rgba(35, 45, 32, 0.24)";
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
      [x + t, y, w - 2 * t, t],
      [x + w - t, y + t * 0.5, t, halfH - t],
      [x + w - t, y + halfH + t * 0.5, t, halfH - t],
      [x + t, y + h - t, w - 2 * t, t],
      [x, y + halfH + t * 0.5, t, halfH - t],
      [x, y + t * 0.5, t, halfH - t],
      [x + t, y + halfH - t * 0.5, w - 2 * t, t],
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

    ctx.save();
    ctx.font = "bold 9px monospace";
    this.withLcdStyle(ctx, ampm === "AM", () => ctx.fillText("AM", 12, 22));
    this.withLcdStyle(ctx, ampm === "PM", () => ctx.fillText("PM", 12, 34));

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

    this.withLcdStyle(ctx, showColon, () => {
      ctx.fillRect(startX + 2 * (dw + gap) - 1, y + 7, 3, 3);
      ctx.fillRect(startX + 2 * (dw + gap) - 1, y + 16, 3, 3);
    });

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

    // 3 Miss icons (cute helmet badge icons)
    ctx.font = "bold 9px sans-serif";
    this.withLcdStyle(ctx, state.misses > 0, () => ctx.fillText("MISS", 316, 18));
    for (let m = 0; m < 3; m++) {
      const mx = 318 + m * 12;
      const my = 26;
      const on = m < state.misses;
      this.withLcdStyle(ctx, on, () => {
        ctx.beginPath();
        ctx.arc(mx + 4.5, my + 4.5, 4, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(mx, my + 4.5, 9, 2);
        ctx.beginPath();
        ctx.arc(mx + 4.5, my + 9.5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  }

  // Teardrop droplet helper
  drawTeardrop(ctx, x, y, size, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.15);
    ctx.bezierCurveTo(size * 0.72, -size * 0.15, size * 0.75, size * 0.65, 0, size * 0.85);
    ctx.bezierCurveTo(-size * 0.75, size * 0.65, -size * 0.72, -size * 0.15, 0, -size * 1.15);
    ctx.fill();
    ctx.restore();
  }

  // Wide 3-tongued licking flame silhouette
  drawFlame(ctx, cx, cy, active, phase) {
    this.withLcdStyle(ctx, active, () => {
      const sway = phase ? 1.8 : -1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 9);
      ctx.quadraticCurveTo(cx - 12, cy + 1, cx - 7 + sway * 0.5, cy - 6);
      ctx.quadraticCurveTo(cx - 4, cy - 2, cx - 3, cy - 3);
      ctx.quadraticCurveTo(cx - 1 + sway, cy - 14, cx + 1 + sway, cy - 15);
      ctx.quadraticCurveTo(cx + 4, cy - 6, cx + 5, cy - 4);
      ctx.quadraticCurveTo(cx + 8 - sway * 0.4, cy - 9, cx + 9, cy - 7);
      ctx.quadraticCurveTo(cx + 12, cy + 2, cx + 8, cy + 9);
      ctx.quadraticCurveTo(cx, cy + 12, cx - 9, cy + 9);
      ctx.fill();

      if (active) {
        // Negative-space inner flame core
        ctx.fillStyle = "#b7c1a7";
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, cy + 6);
        ctx.quadraticCurveTo(cx - 2, cy - 2, cx + sway * 0.4, cy - 5);
        ctx.quadraticCurveTo(cx + 3, cy + 1, cx + 3.5, cy + 6);
        ctx.quadraticCurveTo(cx, cy + 8, cx - 3.5, cy + 6);
        ctx.fill();
      }
    });
  }

  // Captain Pip: Cute cartoon fox/cat firefighter on the roof
  drawRoofFirefighter(ctx, col, active, spraying, singed) {
    const cx = this.colX[col] + 14;
    const cy = 44;
    this.withLcdStyle(ctx, active, () => {
      const jump = singed ? -9 : 0;

      // Trailing hose behind firefighter
      if (!singed) {
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy + 8);
        ctx.quadraticCurveTo(cx - 18, cy + 15, cx - 10, cy + 19);
        ctx.stroke();
      }

      // Boots
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy + 18 + jump, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, cy + 18 + jump, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Legs
      ctx.fillRect(cx - 6.5, cy + 11 + jump, 4, 7);
      ctx.fillRect(cx + 2.5, cy + 11 + jump, 4, 7);

      // Rounded coat / torso
      ctx.beginPath();
      ctx.roundRect(cx - 7.5, cy - 1 + jump, 15, 13, 4);
      ctx.fill();

      // Pointed fox/cat ears peeking under helmet
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 11 + jump);
      ctx.lineTo(cx - 10, cy - 18 + jump);
      ctx.lineTo(cx - 3, cy - 14 + jump);
      ctx.moveTo(cx + 7, cy - 11 + jump);
      ctx.lineTo(cx + 10, cy - 18 + jump);
      ctx.lineTo(cx + 3, cy - 14 + jump);
      ctx.fill();

      // Head + cute snout facing slightly left
      ctx.beginPath();
      ctx.arc(cx, cy - 7 + jump, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx - 6.5, cy - 5 + jump, 3.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fireman helmet dome & curved rear brim
      ctx.beginPath();
      ctx.arc(cx, cy - 9.5 + jump, 7.8, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 9.5 + jump);
      ctx.quadraticCurveTo(cx + 2, cy - 7.5 + jump, cx + 11, cy - 6 + jump);
      ctx.lineTo(cx + 9, cy - 11 + jump);
      ctx.closePath();
      ctx.fill();

      // Arms & Nozzle
      if (singed) {
        // Arms raised in shock + spark puffs
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy + 2 + jump);
        ctx.lineTo(cx - 13, cy - 7 + jump);
        ctx.moveTo(cx + 6, cy + 2 + jump);
        ctx.lineTo(cx + 13, cy - 7 + jump);
        ctx.stroke();

        // Spark stars
        ctx.fillRect(cx - 16, cy - 14 + jump, 3, 3);
        ctx.fillRect(cx + 13, cy - 14 + jump, 3, 3);
      } else {
        // Gloved hands holding curved brass-style nozzle
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy + 2);
        ctx.lineTo(cx - 12, cy + 5);
        ctx.moveTo(cx + 4, cy + 2);
        ctx.lineTo(cx - 8, cy + 6);
        ctx.stroke();

        // Nozzle barrel
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + 4);
        ctx.lineTo(cx - 17, cy + 7);
        ctx.lineTo(cx - 15, cy + 10);
        ctx.lineTo(cx - 9, cy + 7);
        ctx.closePath();
        ctx.fill();
      }

      // Negative-space eye & belt buckle when active
      if (active) {
        ctx.fillStyle = "#b7c1a7";
        ctx.beginPath();
        ctx.arc(cx - 3.5, cy - 6.5 + jump, singed ? 1.8 : 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(cx - 2, cy + 6 + jump, 4, 2.5);
      }
    });
  }

  // Teardrop water stream & splash droplets
  drawWaterStream(ctx, col, active, phase) {
    const centerX = this.colX[col];
    const startY = 58;
    this.withLcdStyle(ctx, active, () => {
      const shift = phase ? 12 : 0;
      for (let i = 0; i < 6; i++) {
        const y = startY + i * 26 + shift;
        if (y < 212) {
          const dropX = centerX + (i % 2 === 0 ? -1.5 : 1.5);
          this.drawTeardrop(ctx, dropX, y, 4.6, Math.PI);
          // Secondary smaller droplets alternating symmetrically around center
          if (i % 2 === 0 && y + 10 < 212) {
            this.drawTeardrop(ctx, centerX + 5.5, y + 10, 3.0, Math.PI);
          } else if (i % 2 === 1 && y + 10 < 212) {
            this.drawTeardrop(ctx, centerX - 5.5, y + 10, 3.0, Math.PI);
          }
        }
      }
      // Symmetrical animated splash droplets near bottom of top screen
      this.drawTeardrop(ctx, centerX - 7, 206, 2.6, -0.6);
      this.drawTeardrop(ctx, centerX + 7, 206, 2.6, 0.6);
    });
  }

  // Spark: Cute cartoon puppy/otter firefighter on the ladder
  drawLadderMechanic(ctx, pos, active) {
    if (pos === 2) {
      const cx = 80;
      const cy = 96;
      this.drawClimbingCharacter(ctx, cx, cy, active);
    } else if (pos === 1) {
      const cx = 64;
      const cy = 94;
      this.drawClimbingCharacter(ctx, cx, cy, active);
    } else if (pos === 0) {
      const cx = 94;
      const cy = 148;
      this.drawGroundCharacter(ctx, cx, cy, active);
    }
  }

  drawClimbingCharacter(ctx, cx, cy, active) {
    this.withLcdStyle(ctx, active, () => {
      // Boots & bent climbing legs
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy + 16, 3.8, 2.3, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, cy + 12, 3.8, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 8);
      ctx.lineTo(cx - 4, cy + 15);
      ctx.moveTo(cx + 2, cy + 7);
      ctx.lineTo(cx + 6, cy + 9);
      ctx.lineTo(cx + 5, cy + 12);
      ctx.stroke();

      // Torso
      ctx.beginPath();
      ctx.roundRect(cx - 6, cy - 3, 12, 12, 4);
      ctx.fill();

      // Head + cute puppy ear + snout
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 10, 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Floppy ear
      ctx.beginPath();
      ctx.ellipse(cx + 5, cy - 9, 2.8, 4.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Cap with visor
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 12.5, 6.8, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - 10, cy - 13, 12, 2.5);

      // Both gloved arms reaching left to wrap/brace the hose patch
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(cx - 17, cy - 2);
      ctx.moveTo(cx - 3, cy + 3);
      ctx.lineTo(cx - 16, cy + 3);
      ctx.stroke();

      if (active) {
        ctx.fillStyle = "#b7c1a7";
        ctx.beginPath();
        ctx.arc(cx - 4.5, cy - 9.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  drawGroundCharacter(ctx, cx, cy, active) {
    this.withLcdStyle(ctx, active, () => {
      // Boots
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy + 18, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, cy + 18, 4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillRect(cx - 5.5, cy + 10, 4, 8);
      ctx.fillRect(cx + 2, cy + 10, 4, 8);

      // Torso leaning slightly right
      ctx.beginPath();
      ctx.roundRect(cx - 6.5, cy - 2, 13, 13, 4);
      ctx.fill();

      // Head + floppy ear + cap facing right toward pump operator
      ctx.beginPath();
      ctx.arc(cx + 1, cy - 9, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy - 8, 2.8, 4.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 1, cy - 11.5, 6.8, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - 1, cy - 12, 12, 2.5);

      // Pointing arm urging Dozer to pump!
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy + 1);
      ctx.lineTo(cx + 18, cy - 1);
      ctx.stroke();

      if (active) {
        ctx.fillStyle = "#b7c1a7";
        ctx.beginPath();
        ctx.arc(cx + 4.5, cy - 8.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Dozer: Cute chubby cartoon bear firefighter in the fire engine
  drawPumpOperator(ctx, slacking, pumpFrame) {
    const cx = 166;
    const cy = 144;

    // Active pumping pose
    this.withLcdStyle(ctx, !slacking, () => {
      const bob = pumpFrame ? -3 : 2;

      // Bear ears + round head
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 14 + bob, 3, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 14 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy - 8 + bob, 7.2, 0, Math.PI * 2);
      ctx.fill();

      // Helmet
      ctx.beginPath();
      ctx.arc(cx, cy - 10 + bob, 7.5, Math.PI, 0);
      ctx.fill();

      // Chubby torso
      ctx.beginPath();
      ctx.roundRect(cx - 8, cy - 1, 16, 14, 5);
      ctx.fill();

      // Arms gripping tall pump lever
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 2);
      ctx.lineTo(cx - 17, cy + bob);
      ctx.moveTo(cx - 17, cy - 7 + bob);
      ctx.lineTo(cx - 17, cy + 12);
      ctx.stroke();

      // Motion lines
      if (!slacking) {
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - 23, cy - 4 + bob);
        ctx.lineTo(cx - 23, cy + 4 + bob);
        ctx.stroke();
      }
    });

    // Reclined slacking pose with boots propped up
    this.withLcdStyle(ctx, slacking, () => {
      // Reclined head & bear ears
      ctx.beginPath();
      ctx.arc(cx + 9, cy + 4, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 13, cy - 2, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Reclined body
      ctx.beginPath();
      ctx.roundRect(cx - 7, cy + 5, 16, 10, 4);
      ctx.fill();

      // Oversized boots propped up on dashboard
      ctx.lineWidth = 3.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 8);
      ctx.lineTo(cx - 16, cy + 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy - 1, 3.5, 4.5, 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "bold 9px sans-serif";
      ctx.fillText("Zzz", cx + 16, cy - 5);
    });
  }

  // Stage Clear cheering companion cameo on right roof ledge
  drawStageClearCameo(ctx, active, phase) {
    const cx = 304;
    const cy = 44;
    this.withLcdStyle(ctx, active, () => {
      const wave = phase ? -5 : -1;
      ctx.beginPath();
      ctx.arc(cx, cy - 7, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(cx - 6, cy, 12, 12, 4);
      ctx.fill();
      ctx.fillRect(cx - 5, cy + 12, 3.5, 6);
      ctx.fillRect(cx + 1.5, cy + 12, 3.5, 6);

      // Waving arm
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 2);
      ctx.lineTo(cx - 12, cy - 6 + wave);
      ctx.stroke();

      // Little star/heart icon
      ctx.beginPath();
      ctx.arc(cx - 14, cy - 15 + wave, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Organic swollen hose-pulse bulge aligned with hose angle
  drawHoseBulge(ctx, x, y, angle, active) {
    this.withLcdStyle(ctx, active, () => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.bezierCurveTo(-11, -3, -11, 3, -7, 9);
      ctx.bezierCurveTo(-2, 11, 2, 11, 7, 9);
      ctx.bezierCurveTo(11, 3, 11, -3, 7, -9);
      ctx.bezierCurveTo(2, -11, -2, -11, -7, -9);
      ctx.fill();
      ctx.restore();
    });
  }

  // Fan-shaped burst of teardrop droplets spurting from hose leak
  drawLeakSpray(ctx, x, y, active, phase) {
    this.withLcdStyle(ctx, active, () => {
      const d = phase ? 4 : 0;
      this.drawTeardrop(ctx, x - 10 - d, y - 5, 3.6, -1.2);
      this.drawTeardrop(ctx, x - 18 - d, y + 1, 4.2, -1.55);
      this.drawTeardrop(ctx, x - 12 - d, y + 7, 3.4, -1.9);
      this.drawTeardrop(ctx, x - 26 - d, y + 4, 2.8, -1.65);
    });
  }

  renderTop(state) {
    const ctx = this.topCtx;
    this.drawLcdBackground(ctx);
    this.drawTopOverlay(ctx);
    this.drawReadout(ctx, state);

    const phase = state.animPhase;

    // Upper hose bulge nodes (3..6) with tangent angles
    const upperNodes = [
      [46, 184, 0],
      [48, 152, 0.2],
      [60, 126, 0.58],
      [84, 92, 1.05],
    ];
    upperNodes.forEach((pt, idx) => {
      const nodeId = idx + 3;
      this.drawHoseBulge(ctx, pt[0], pt[1], pt[2], state.bulges.includes(nodeId));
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

    // Stage clear cheering companion cameo
    this.drawStageClearCameo(ctx, state.mode === "STAGE_CLEAR", phase);

    // Upper window flames (rows 3, 4, 5)
    for (let r = 3; r <= 5; r++) {
      const ry = this.topRowY[r - 3];
      for (let c = 0; c < 3; c++) {
        this.drawFlame(ctx, this.colX[c], ry, state.flames[c][r], phase);
      }
    }

    // Roof-edge danger flame (miss indicator)
    for (let c = 0; c < 3; c++) {
      this.drawFlame(ctx, this.colX[c], 64, state.missCol === c, phase);
    }
  }

  renderBottom(state) {
    const ctx = this.bottomCtx;
    this.drawLcdBackground(ctx);
    this.drawBottomOverlay(ctx);

    const phase = state.animPhase;

    // Lower hose bulge nodes (0..2)
    const lowerNodes = [
      [54, 162, -0.7],
      [46, 128, 0],
      [46, 94, 0],
    ];
    lowerNodes.forEach((pt, idx) => {
      this.drawHoseBulge(ctx, pt[0], pt[1], pt[2], state.bulges.includes(idx));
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
