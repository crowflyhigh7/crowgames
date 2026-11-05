/**
 * CrowBrix - 시각 효과 및 파티클 시스템
 * 벽돌 파편, 충돌 스파크, 충격파 링, 플로팅 텍스트(콤보/점수)
 */
class Particle {
    constructor(x, y, color, size, vx, vy, gravity = 0.15, decay = 0.02) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = size;
        this.vx = vx;
        this.vy = vy;
        this.gravity = gravity;
        this.decay = decay;
        this.alpha = 1.0;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += this.gravity;
        this.vx *= 0.98;
        this.rotation += this.rotSpeed;
        this.alpha -= this.decay;
        return this.alpha > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.alpha);
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 6;
        ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
        ctx.restore();
    }
}

class FloatingText {
    constructor(x, y, text, color = '#ffffff', fontSize = 16) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.fontSize = fontSize;
        this.alpha = 1.0;
        this.vy = -1.5;
        this.scale = 1.2;
    }

    update() {
        this.y += this.vy;
        this.vy *= 0.96;
        this.alpha -= 0.025;
        if (this.scale > 1.0) this.scale -= 0.02;
        return this.alpha > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.alpha);
        ctx.translate(this.x, this.y);
        ctx.scale(this.scale, this.scale);
        ctx.font = `bold ${this.fontSize}px 'Segoe UI', Pretendard, sans-serif`;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 8;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.text, 0, 0);
        ctx.restore();
    }
}

class Shockwave {
    constructor(x, y, color = '#00f2fe', maxRadius = 45) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = 5;
        this.maxRadius = maxRadius;
        this.alpha = 0.9;
        this.lineWidth = 3;
    }

    update() {
        this.radius += (this.maxRadius - this.radius) * 0.18 + 0.5;
        this.alpha -= 0.04;
        this.lineWidth = Math.max(0.5, this.lineWidth * 0.92);
        return this.alpha > 0 && this.radius < this.maxRadius;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.alpha);
        ctx.strokeStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.lineWidth = this.lineWidth;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

class ParticleManager {
    constructor() {
        this.particles = [];
        this.floatingTexts = [];
        this.shockwaves = [];
    }

    // 벽돌 파괴 시 사각 파편 조각들 분출
    addBrickDebris(x, y, width, height, color, count = 14) {
        for (let i = 0; i < count; i++) {
            const px = x + Math.random() * width;
            const py = y + Math.random() * height;
            const size = 3 + Math.random() * 5;
            const angle = Math.random() * Math.PI * 2;
            const speed = 1.5 + Math.random() * 4.5;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed - 1.5; // 약간 위로 튀김
            this.particles.push(new Particle(px, py, color, size, vx, vy, 0.15, 0.02 + Math.random() * 0.02));
        }
    }

    // 충돌 시 번쩍이는 스파크
    addSparks(x, y, color = '#ffffff', count = 8) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 4;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = 2 + Math.random() * 3;
            this.particles.push(new Particle(x, y, color, size, vx, vy, 0.05, 0.05));
        }
    }

    // 폭탄 폭발 효과 (화염 파편 + 충격파)
    addExplosion(x, y) {
        const colors = ['#ff3300', '#ff9900', '#ffff00', '#ffffff'];
        for (let i = 0; i < 35; i++) {
            const color = colors[Math.floor(Math.random() * colors.length)];
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.5 + Math.random() * 6.5;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = 4 + Math.random() * 6;
            this.particles.push(new Particle(x, y, color, size, vx, vy, 0.1, 0.018));
        }
        this.shockwaves.push(new Shockwave(x, y, '#ffaa00', 80));
    }

    // 충격파 링 생성
    addShockwave(x, y, color = '#00f2fe', maxRadius = 40) {
        this.shockwaves.push(new Shockwave(x, y, color, maxRadius));
    }

    // 플로팅 텍스트 (점수, 콤보 등)
    addFloatingText(x, y, text, color = '#ffffff', fontSize = 16) {
        this.floatingTexts.push(new FloatingText(x, y, text, color, fontSize));
    }

    update() {
        this.particles = this.particles.filter(p => p.update());
        this.floatingTexts = this.floatingTexts.filter(t => t.update());
        this.shockwaves = this.shockwaves.filter(s => s.update());
    }

    draw(ctx) {
        for (let s of this.shockwaves) s.draw(ctx);
        for (let p of this.particles) p.draw(ctx);
        for (let t of this.floatingTexts) t.draw(ctx);
    }

    clear() {
        this.particles = [];
        this.floatingTexts = [];
        this.shockwaves = [];
    }
}

window.particleManager = new ParticleManager();
