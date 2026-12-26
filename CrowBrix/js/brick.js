/**
 * CrowBrix - 벽돌(Brick) 및 레벨 디자인 시스템
 * 일반 벽돌, 다단 내구도 벽돌, 폭탄 벽돌, 강철 벽돌, 하트 벽돌 지원
 */
class Brick {
    constructor(x, y, width, height, type = 1, options = null) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type;
        this.rowIndex = options && typeof options.rowIndex === 'number' ? options.rowIndex : 4;
        this.classicShade = options && options.classicShade ? options.classicShade : '#ffffff';
        
        // 타입별 속성 설정
        this.isSteel = (type === 'S');
        this.isBomb = (type === 'B');
        this.isHeart = (type === 'H');

        if (options && typeof options.points === 'number') {
            this.maxHp = 1;
            this.hp = 1;
            this.points = options.points;
            this.color = this.classicShade;
            this.glowColor = this.classicShade;
        } else if (this.isSteel) {
            this.maxHp = Infinity;
            this.hp = Infinity;
            this.points = 0;
            this.color = '#718096';
            this.glowColor = '#a0aec0';
        } else if (this.isBomb) {
            this.maxHp = 1;
            this.hp = 1;
            this.points = 250;
            this.color = '#ff3366';
            this.glowColor = '#ff0033';
        } else if (this.isHeart) {
            this.maxHp = 1;
            this.hp = 1;
            this.points = 300;
            this.color = '#ff6b8b';
            this.glowColor = '#ff3366';
        } else {
            // 숫자형 (1, 2, 3 등)
            const numHp = parseInt(type) || 1;
            this.maxHp = numHp;
            this.hp = numHp;
            this.points = numHp * 100;
            this.setColorByHp();
        }

        this.destroyed = false;
        this.pulse = Math.random() * Math.PI * 2;
    }

    setColorByHp() {
        if (this.isSteel || this.isBomb || this.isHeart) return;

        // HP에 따른 색상 정의 (네온 팔레트)
        if (this.hp === 3) {
            this.color = '#ff4b2b';
            this.glowColor = '#ff416c';
        } else if (this.hp === 2) {
            this.color = '#f7b733';
            this.glowColor = '#fc4a1a';
        } else {
            // HP 1
            const palette = ['#00f2fe', '#4facfe', '#43e97b', '#38f9d7', '#fa709a', '#fee140'];
            const hash = Math.abs(Math.floor(this.x * 13 + this.y * 7)) % palette.length;
            this.color = palette[hash];
            this.glowColor = this.color;
        }
    }

    // 피격 처리
    hit(damage = 1, forceDestroy = false) {
        if (this.destroyed) return false;

        if (this.isSteel) {
            if (forceDestroy) {
                this.destroyed = true;
                return true;
            }
            window.soundManager.playPaddleHit(0);
            window.particleManager.addSparks(this.x + this.width / 2, this.y + this.height / 2, '#a0aec0', 6);
            return false;
        }

        this.hp -= damage;
        this.setColorByHp();

        if (this.hp <= 0 || forceDestroy) {
            this.destroyed = true;
            return true;
        } else {
            window.soundManager.playBrickHit(this.hp);
            window.particleManager.addBrickDebris(this.x, this.y, this.width, this.height, this.color, 6);
            return false;
        }
    }

    update(dt = 1) {
        this.pulse += 0.06 * dt;
    }

    draw(ctx, isClassic = false) {
        if (this.destroyed) return;

        if (isClassic) {
            ctx.save();
            ctx.fillStyle = this.classicShade || '#ffffff';
            ctx.fillRect(Math.round(this.x), Math.round(this.y), Math.round(this.width), Math.round(this.height));
            ctx.restore();
            return;
        }

        ctx.save();
        const radius = 4;
        
        // 둥근 사각형 경로
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, [radius]);

        // 그라데이션 및 스타일
        const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.2, this.color);
        grad.addColorStop(1, this.color);

        ctx.fillStyle = grad;
        ctx.shadowColor = this.glowColor;
        ctx.shadowBlur = this.isBomb ? 12 + Math.sin(this.pulse) * 4 : 8;
        ctx.fill();

        // 외곽선
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 특수 벽돌 아이콘 / 텍스트 표시
        if (this.isBomb) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💣', this.x + this.width / 2, this.y + this.height / 2);
        } else if (this.isHeart) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💖', this.x + this.width / 2, this.y + this.height / 2);
        } else if (this.isSteel) {
            // 강철 무늬
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(this.x + 5, this.y + this.height - 4);
            ctx.lineTo(this.x + this.width - 5, this.y + 4);
            ctx.stroke();
        } else if (this.maxHp > 1 && this.hp < this.maxHp) {
            // 균열(크랙) 효과 그리기
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(this.x + this.width * 0.3, this.y + 2);
            ctx.lineTo(this.x + this.width * 0.5, this.y + this.height * 0.6);
            ctx.lineTo(this.x + this.width * 0.7, this.y + this.height - 2);
            ctx.stroke();
        }

        ctx.restore();
    }
}

class LevelManager {
    constructor() {
        this.levels = [
            // Stage 1: Welcome (초급 - 상쾌한 워밍업)
            {
                name: "STAGE 1: WARM UP",
                cols: 10,
                rows: 5,
                grid: [
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 2, 1, 1, 2, 2, 1, 1, 2, 1],
                    [1, 1, 'B', 1, 1, 1, 1, 'B', 1, 1],
                    [1, 1, 1, 1, 'H', 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
                ]
            },
            // Stage 2: Space Invader (외계 침략자 패턴)
            {
                name: "STAGE 2: ALIEN DEFENSE",
                cols: 11,
                rows: 7,
                grid: [
                    [0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0],
                    [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
                    [0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0],
                    [0, 2, 2, 0, 2, 2, 2, 0, 2, 2, 0],
                    [2, 2, 2, 2, 2, 'B', 2, 2, 2, 2, 2],
                    [2, 0, 2, 2, 2, 2, 2, 2, 2, 0, 2],
                    [2, 0, 2, 0, 0, 'H', 0, 0, 2, 0, 2]
                ]
            },
            // Stage 3: The Fortress (강철 요새)
            {
                name: "STAGE 3: STEEL FORTRESS",
                cols: 10,
                rows: 7,
                grid: [
                    ['S', 3, 3, 3, 'S', 'S', 3, 3, 3, 'S'],
                    [2, 2, 'B', 2, 2, 2, 2, 'B', 2, 2],
                    ['S', 1, 1, 1, 'S', 'S', 1, 1, 1, 'S'],
                    [0, 2, 'S', 2, 'H', 'H', 2, 'S', 2, 0],
                    [0, 0, 2, 2, 'B', 'B', 2, 2, 0, 0],
                    [0, 0, 0, 3, 3, 3, 3, 0, 0, 0],
                    [0, 0, 0, 0, 'S', 'S', 0, 0, 0, 0]
                ]
            },
            // Stage 4: Diamond Vault (다이아몬드 볼트)
            {
                name: "STAGE 4: DIAMOND VAULT",
                cols: 11,
                rows: 8,
                grid: [
                    [0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0],
                    [0, 0, 0, 0, 3, 'B', 3, 0, 0, 0, 0],
                    [0, 0, 0, 3, 2, 2, 2, 3, 0, 0, 0],
                    [0, 0, 3, 2, 1, 'H', 1, 2, 3, 0, 0],
                    [0, 3, 2, 1, 0, 'S', 0, 1, 2, 3, 0],
                    [0, 0, 3, 2, 1, 1, 1, 2, 3, 0, 0],
                    [0, 0, 0, 3, 2, 'B', 2, 3, 0, 0, 0],
                    [0, 0, 0, 0, 3, 3, 3, 0, 0, 0, 0]
                ]
            },
            // Stage 5: Crown of CrowBrix (최종 스테이지)
            {
                name: "STAGE 5: CROW MATRIX",
                cols: 12,
                rows: 8,
                grid: [
                    ['S', 3, 3, 'B', 3, 'H', 'H', 3, 'B', 3, 3, 'S'],
                    [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3],
                    [2, 2, 'S', 1, 1, 'B', 'B', 1, 1, 'S', 2, 2],
                    [2, 1, 1, 1, 2, 3, 3, 2, 1, 1, 1, 2],
                    [1, 1, 'B', 1, 3, 'S', 'S', 3, 1, 'B', 1, 1],
                    [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
                    [0, 1, 2, 3, 'B', 0, 0, 'B', 3, 2, 1, 0],
                    [0, 0, 1, 2, 3, 'H', 'H', 3, 2, 1, 0, 0]
                ]
            }
        ];
    }

    createBricks(stageIndex, canvasWidth) {
        const levelData = this.levels[stageIndex % this.levels.length];
        const bricks = [];
        
        const padding = 8;
        const marginTop = 70;
        const marginLeft = 35;
        const availableWidth = canvasWidth - marginLeft * 2;
        
        const cols = levelData.cols;
        const brickWidth = (availableWidth - (cols - 1) * padding) / cols;
        const brickHeight = 24;

        for (let r = 0; r < levelData.grid.length; r++) {
            for (let c = 0; c < levelData.grid[r].length; c++) {
                const cell = levelData.grid[r][c];
                if (cell !== 0) {
                    const bx = marginLeft + c * (brickWidth + padding);
                    const by = marginTop + r * (brickHeight + padding);
                    bricks.push(new Brick(bx, by, brickWidth, brickHeight, cell));
                }
            }
        }

        return { bricks, name: levelData.name };
    }

    createClassicBricks(stageIndex, canvasWidth) {
        const bricks = [];
        const rows = 8;
        const cols = 14;
        const paddingX = 4;
        const paddingY = 4;
        const marginTop = 96;
        const marginLeft = 18;
        const availableWidth = canvasWidth - marginLeft * 2;
        const brickWidth = (availableWidth - (cols - 1) * paddingX) / cols;
        const brickHeight = 16;

        // 1976 아타리 Breakout 4개 대역 배점 및 흑백 명도 (위에서 아래로 7, 5, 3, 1점)
        const bandConfig = [
            { points: 7, shade: '#ffffff' },
            { points: 5, shade: '#dedede' },
            { points: 3, shade: '#bdbdbd' },
            { points: 1, shade: '#9c9c9c' }
        ];

        for (let r = 0; r < rows; r++) {
            const band = bandConfig[Math.floor(r / 2)];
            for (let c = 0; c < cols; c++) {
                const bx = marginLeft + c * (brickWidth + paddingX);
                const by = marginTop + r * (brickHeight + paddingY);
                bricks.push(new Brick(bx, by, brickWidth, brickHeight, 1, {
                    rowIndex: r,
                    points: band.points,
                    classicShade: band.shade
                }));
            }
        }

        return { bricks, name: `SCREEN ${stageIndex + 1}` };
    }
}

window.levelManager = new LevelManager();
