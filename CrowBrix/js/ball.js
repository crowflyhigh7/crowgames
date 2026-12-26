/**
 * CrowBrix - 볼(Ball) 물리 및 렌더링 클래스
 * 벽 및 패들 반사 물리, 트레일 잔상, 파이어볼(관통) 모드 지원
 */
class Ball {
    constructor(x, y, radius = 8, baseSpeed = 10) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.baseSpeed = baseSpeed;
        this.speed = this.baseSpeed;
        this.maxSpeed = Math.max(16, this.baseSpeed + 5.0); // 최대 속도 제한
        this.vx = 0;
        this.vy = 0;
        this.isStuck = true; // 시작 시 패들에 붙어 있음
        this.stuckOffsetX = 0; // 패들 중심 기준 오프셋
        
        // 특수 상태
        this.isFireball = false; // 벽돌 관통 상태
        this.fireballTimer = 0;

        // 트레일 잔상 배열
        this.trail = [];
        this.maxTrailLength = 12;
        this.hitTopWallThisFrame = false;
        
        // 시각 효과
        this.color = '#00f2fe';
        this.glowColor = '#00c6ff';
    }

    // 패들에 부착
    stickToPaddle(paddleX, paddleWidth, paddleY) {
        this.isStuck = true;
        this.x = paddleX + paddleWidth / 2 + this.stuckOffsetX;
        this.y = paddleY - this.radius - 1;
        this.vx = 0;
        this.vy = 0;
    }

    // 기본 속도 갱신 (스테이지 및 배속 변경 지원)
    setBaseSpeed(newBaseSpeed) {
        const ratio = this.speed / (this.baseSpeed || 1);
        this.baseSpeed = newBaseSpeed;
        this.maxSpeed = Math.max(16, this.baseSpeed + 5.0);
        this.speed = Math.max(this.baseSpeed, this.baseSpeed * ratio);
        this.normalizeSpeed();
    }

    // 발사
    launch(angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.4) {
        if (!this.isStuck) return;
        this.isStuck = false;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = -Math.abs(Math.sin(angle) * this.speed);
        if (Math.abs(this.vy) < 2.5) {
            this.vy = -3.5; // 너무 수평으로 날아가지 않도록 보정
        }
    }

    // 파이어볼 활성화
    setFireball(duration = 10) {
        this.isFireball = true;
        this.fireballTimer = duration;
    }

    // 속도 보정 (최대/최소 유지)
    normalizeSpeed() {
        const curSpeed = Math.hypot(this.vx, this.vy);
        if (curSpeed === 0) return;
        this.vx = (this.vx / curSpeed) * this.speed;
        this.vy = (this.vy / curSpeed) * this.speed;
        
        // 너무 평평한 수평 각도 방지 (지루한 가로 왕복 방지)
        if (Math.abs(this.vy) < 2.0) {
            this.vy = this.vy >= 0 ? 2.5 : -2.5;
            const newCurSpeed = Math.hypot(this.vx, this.vy);
            this.vx = (this.vx / newCurSpeed) * this.speed;
            this.vy = (this.vy / newCurSpeed) * this.speed;
        }
    }

    update(dt = 1, isClassic = false) {
        if (this.isStuck) return;

        // 파이어볼 타이머
        if (this.isFireball) {
            this.fireballTimer -= dt / 60;
            if (this.fireballTimer <= 0) {
                this.isFireball = false;
            }
        }

        // 트레일 저장 (클래식 모드에서는 미사용)
        if (!isClassic) {
            this.trail.unshift({ x: this.x, y: this.y });
            if (this.trail.length > this.maxTrailLength) {
                this.trail.pop();
            }
        } else if (this.trail.length > 0) {
            this.trail = [];
        }

        // 위치 갱신
        this.x += this.vx;
        this.y += this.vy;
    }

    // 벽 충돌 검사 (좌, 우, 상)
    checkWallCollision(canvasWidth, canvasHeight, isClassic = false) {
        this.hitTopWallThisFrame = false;
        if (this.isStuck) return false;

        let bounced = false;

        // 좌측 벽
        if (this.x - this.radius < 0) {
            this.x = this.radius;
            this.vx = Math.abs(this.vx);
            bounced = true;
        }
        // 우측 벽
        else if (this.x + this.radius > canvasWidth) {
            this.x = canvasWidth - this.radius;
            this.vx = -Math.abs(this.vx);
            bounced = true;
        }

        // 상단 벽
        if (this.y - this.radius < 0) {
            this.y = this.radius;
            this.vy = Math.abs(this.vy);
            bounced = true;
            this.hitTopWallThisFrame = true;
        }

        if (bounced) {
            window.soundManager.playWallHit();
            if (!isClassic) {
                window.particleManager.addSparks(this.x, this.y, '#ffffff', 4);
            }
        }

        // 바닥에 떨어졌는지 여부 반환
        return this.y - this.radius > canvasHeight;
    }

    // 패들과 충돌 검사
    checkPaddleCollision(paddle, isClassic = false) {
        if (this.isStuck || this.vy <= 0) return false; // 아래로 떨어지는 중일 때만 검사

        const closestX = Math.max(paddle.x, Math.min(this.x, paddle.x + paddle.width));
        const closestY = Math.max(paddle.y, Math.min(this.y, paddle.y + paddle.height));

        const distX = this.x - closestX;
        const distY = this.y - closestY;
        const distSq = distX * distX + distY * distY;

        if (distSq < this.radius * this.radius) {
            // 패들 표면보다 공 중심이 약간 위로 보정
            this.y = paddle.y - this.radius - 0.5;

            // 패들 중심으로부터의 상대적 거리 (-1.0 ~ +1.0)
            const hitOffset = (this.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
            const clampedOffset = Math.max(-0.95, Math.min(0.95, hitOffset));

            // 각도 계산 (최대 약 65도 각도)
            const maxBounceAngle = (70 * Math.PI) / 180;
            const bounceAngle = clampedOffset * maxBounceAngle - Math.PI / 2;

            // 랠리 가속: 네온 모드에서만 패들 반사마다 점진 가속 (클래식 모드는 원작 타격 수/상단 줄 규칙 사용)
            if (!isClassic) {
                this.speed = Math.min(this.maxSpeed, this.speed + 0.15);
            }

            this.vx = Math.cos(bounceAngle) * this.speed;
            this.vy = Math.sin(bounceAngle) * this.speed;
            this.normalizeSpeed();

            // 효과음 및 시각 효과
            window.soundManager.playPaddleHit(clampedOffset);
            if (!isClassic) {
                window.particleManager.addSparks(this.x, paddle.y, '#00f2fe', 8);
            }

            return true;
        }
        return false;
    }

    draw(ctx, isClassic = false) {
        if (isClassic) {
            const s = Math.round(this.radius * 1.8);
            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(this.x - s / 2), Math.round(this.y - s / 2), s, s);
            ctx.restore();
            return;
        }

        // 색상 결정
        const mainColor = this.isFireball ? '#ff3300' : this.color;
        const glowColor = this.isFireball ? '#ff9900' : this.glowColor;

        // 트레일 그리기
        for (let i = 0; i < this.trail.length; i++) {
            const point = this.trail[i];
            const ratio = 1 - i / this.trail.length;
            ctx.save();
            ctx.beginPath();
            ctx.arc(point.x, point.y, this.radius * ratio * 0.85, 0, Math.PI * 2);
            ctx.fillStyle = mainColor;
            ctx.globalAlpha = ratio * 0.4;
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 8 * ratio;
            ctx.fill();
            ctx.restore();
        }

        // 공 본체
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        
        // 그라데이션 광택
        const grad = ctx.createRadialGradient(
            this.x - this.radius * 0.3,
            this.y - this.radius * 0.3,
            this.radius * 0.1,
            this.x,
            this.y,
            this.radius
        );
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, mainColor);
        grad.addColorStop(1, glowColor);

        ctx.fillStyle = grad;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = this.isFireball ? 20 : 12;
        ctx.fill();
        ctx.restore();
    }
}
