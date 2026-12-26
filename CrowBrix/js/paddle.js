/**
 * CrowBrix - 패들(Paddle) 및 레이저 시스템
 * 부드러운 조작감(키보드/마우스/터치), 크기 확장 파워업, 레이저 건 발사 기능
 */
class LaserBullet {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 4;
        this.height = 14;
        this.vy = -15;
        this.color = '#ff0055';
    }

    update() {
        this.y += this.vy;
        return this.y + this.height > 0;
    }

    draw(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.shadowColor = '#ff0055';
        ctx.shadowBlur = 10;
        ctx.fillRect(this.x - this.width / 2, this.y, this.width, this.height);
        
        // 밝은 코어
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(this.x - this.width / 4, this.y + 2, this.width / 2, this.height - 4);
        ctx.restore();
    }
}

class Paddle {
    constructor(canvasWidth, canvasHeight) {
        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        
        this.baseWidth = 110;
        this.width = this.baseWidth;
        this.height = 16;
        this.targetWidth = this.baseWidth;
        
        this.x = (canvasWidth - this.width) / 2;
        this.y = canvasHeight - 38;
        this.speed = 13;
        this.vx = 0;

        // 조작 입력 상태
        this.moveLeft = false;
        this.moveRight = false;
        this.useMouse = true;
        this.mouseX = this.x + this.width / 2;

        // 레이저 시스템
        this.hasLaser = false;
        this.laserTimer = 0;
        this.laserCooldown = 0;
        this.bullets = [];

        // 크기 확장 타이머
        this.expandTimer = 0;
        this.isShrunk = false;

        // 네온 스타일 색상
        this.primaryColor = '#00f2fe';
        this.secondaryColor = '#4facfe';
        this.glowColor = '#00f2fe';
    }

    // 패들 크기 확장 활성화
    expand(duration = 15) {
        this.targetWidth = 165;
        this.expandTimer = duration;
    }

    // 1976 클래식 모드: 천장 돌파 시 패들 절반 축소
    shrinkClassic() {
        if (!this.isShrunk) {
            this.isShrunk = true;
            this.targetWidth = Math.round(this.baseWidth * 0.5);
            this.width = this.targetWidth;
        }
    }

    // 1976 클래식 모드: 새 공/스테이지 시 기본 너비 복구
    restoreClassicWidth() {
        this.isShrunk = false;
        this.targetWidth = this.baseWidth;
        this.width = this.baseWidth;
    }

    // 레이저 무기 활성화
    enableLaser(duration = 12) {
        this.hasLaser = true;
        this.laserTimer = duration;
    }

    shootLaser() {
        if (!this.hasLaser || this.laserCooldown > 0) return;
        
        const leftBarrel = this.x + 10;
        const rightBarrel = this.x + this.width - 10;
        this.bullets.push(new LaserBullet(leftBarrel, this.y));
        this.bullets.push(new LaserBullet(rightBarrel, this.y));

        window.soundManager.playLaser();
        this.laserCooldown = 15; // 약 0.25초 쿨다운
        
        // 발사 스파크
        window.particleManager.addSparks(leftBarrel, this.y, '#ff0055', 4);
        window.particleManager.addSparks(rightBarrel, this.y, '#ff0055', 4);
    }

    update(dt = 1) {
        // 크기 애니메이션 (너비 점진적 보간)
        if (this.expandTimer > 0) {
            this.expandTimer -= dt / 60;
            if (this.expandTimer <= 0) {
                this.targetWidth = this.baseWidth;
            }
        }
        this.width += (this.targetWidth - this.width) * 0.15;

        // 레이저 타이머
        if (this.hasLaser) {
            this.laserTimer -= dt / 60;
            if (this.laserTimer <= 0) {
                this.hasLaser = false;
            }
        }
        if (this.laserCooldown > 0) {
            this.laserCooldown -= dt;
        }

        // 이동 처리 (마우스 vs 키보드)
        if (this.useMouse) {
            const targetX = this.mouseX - this.width / 2;
            this.x += (targetX - this.x) * 0.52;
        } else {
            if (this.moveLeft) {
                this.x -= this.speed;
            }
            if (this.moveRight) {
                this.x += this.speed;
            }
        }

        // 화면 밖 경계 제한
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > this.canvasWidth) {
            this.x = this.canvasWidth - this.width;
        }

        // 총알 갱신
        this.bullets = this.bullets.filter(b => b.update());
    }

    draw(ctx, isClassic = false) {
        if (isClassic) {
            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(this.x), Math.round(this.y + 2), Math.round(this.width), 12);
            ctx.restore();
            return;
        }

        // 총알 그리기
        for (let bullet of this.bullets) {
            bullet.draw(ctx);
        }

        ctx.save();
        
        // 레이저 포탑 표시
        if (this.hasLaser) {
            ctx.fillStyle = '#ff0055';
            ctx.shadowColor = '#ff0055';
            ctx.shadowBlur = 8;
            ctx.fillRect(this.x + 6, this.y - 6, 8, 8);
            ctx.fillRect(this.x + this.width - 14, this.y - 6, 8, 8);
        }

        // 패들 메인 몸체 (둥근 모서리 네온 바)
        const radius = this.height / 2;
        ctx.beginPath();
        ctx.moveTo(this.x + radius, this.y);
        ctx.lineTo(this.x + this.width - radius, this.y);
        ctx.arcTo(this.x + this.width, this.y, this.x + this.width, this.y + this.height, radius);
        ctx.arcTo(this.x + this.width, this.y + this.height, this.x + this.width - radius, this.y + this.height, radius);
        ctx.lineTo(this.x + radius, this.y + this.height);
        ctx.arcTo(this.x, this.y + this.height, this.x, this.y, radius);
        ctx.arcTo(this.x, this.y, this.x + radius, this.y, radius);
        ctx.closePath();

        // 그라데이션 채우기
        const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        if (this.hasLaser) {
            grad.addColorStop(0, '#ff4b72');
            grad.addColorStop(1, '#ff0844');
            ctx.shadowColor = '#ff0844';
        } else {
            grad.addColorStop(0, this.primaryColor);
            grad.addColorStop(1, this.secondaryColor);
            ctx.shadowColor = this.glowColor;
        }

        ctx.fillStyle = grad;
        ctx.shadowBlur = 14;
        ctx.fill();

        // 중앙 코어 라이트
        ctx.beginPath();
        const coreWidth = this.width * 0.45;
        ctx.roundRect(this.x + (this.width - coreWidth) / 2, this.y + 3, coreWidth, 3, [2]);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 6;
        ctx.fill();

        ctx.restore();
    }

    reset() {
        this.width = this.baseWidth;
        this.targetWidth = this.baseWidth;
        this.x = (this.canvasWidth - this.width) / 2;
        this.hasLaser = false;
        this.bullets = [];
        this.laserTimer = 0;
        this.expandTimer = 0;
        this.isShrunk = false;
    }
}
