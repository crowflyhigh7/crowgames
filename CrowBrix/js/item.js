/**
 * CrowBrix - 아이템(Item) 드롭 및 파워업 시스템
 * 멀티볼, 패들 확장, 레이저 무기, 파이어볼, 슬로우, 라이프, 쉴드
 */

const ITEM_TYPES = {
    MULTI_BALL: {
        id: 'MULTI_BALL',
        icon: '⚡',
        name: 'MULTI BALL',
        color: '#00f2fe',
        weight: 20
    },
    EXPAND_PADDLE: {
        id: 'EXPAND_PADDLE',
        icon: '↔️',
        name: 'EXPAND',
        color: '#43e97b',
        weight: 20
    },
    LASER: {
        id: 'LASER',
        icon: '🔫',
        name: 'LASER CANNON',
        color: '#ff0055',
        weight: 15
    },
    FIREBALL: {
        id: 'FIREBALL',
        icon: '🔥',
        name: 'FIREBALL',
        color: '#ff9900',
        weight: 15
    },
    SLOW: {
        id: 'SLOW',
        icon: '⏳',
        name: 'SLOW MOTION',
        color: '#a18cd1',
        weight: 12
    },
    SHIELD: {
        id: 'SHIELD',
        icon: '🛡️',
        name: 'BOTTOM SHIELD',
        color: '#38f9d7',
        weight: 10
    },
    LIFE: {
        id: 'LIFE',
        icon: '💖',
        name: 'EXTRA LIFE',
        color: '#ff416c',
        weight: 8
    }
};

class DropItem {
    constructor(x, y, typeKey) {
        this.x = x;
        this.y = y;
        this.width = 28;
        this.height = 28;
        this.type = ITEM_TYPES[typeKey] || ITEM_TYPES.MULTI_BALL;
        this.vy = 3.2;
        this.pulse = 0;
    }

    update(dt = 1) {
        this.y += this.vy * dt;
        this.pulse += 0.08 * dt;
    }

    // 패들과 충돌 검사
    checkPaddleCollision(paddle) {
        return (
            this.x + this.width > paddle.x &&
            this.x < paddle.x + paddle.width &&
            this.y + this.height > paddle.y &&
            this.y < paddle.y + paddle.height
        );
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        // 알약/캡슐 배경
        const r = this.width / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = this.type.color;
        ctx.lineWidth = 2.5;
        ctx.shadowColor = this.type.color;
        ctx.shadowBlur = 10 + Math.sin(this.pulse) * 4;
        
        ctx.fill();
        ctx.stroke();

        // 내부 아이콘
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.type.icon, cx, cy + 1);

        ctx.restore();
    }
}

class ItemManager {
    constructor() {
        this.items = [];
        this.dropChance = 0.28; // 벽돌 부술 때 28% 확률로 아이템 드롭
    }

    // 벽돌 파괴 시 확률적 아이템 생성
    tryDropItem(brick) {
        // 하트 벽돌은 100% 라이프 드롭
        if (brick.isHeart) {
            this.items.push(new DropItem(brick.x + brick.width / 2 - 14, brick.y, 'LIFE'));
            return;
        }

        if (Math.random() > this.dropChance) return;

        // 가중치 기반 랜덤 선택
        const keys = Object.keys(ITEM_TYPES).filter(k => k !== 'LIFE'); // 라이프는 하트 벽돌 위주
        const totalWeight = keys.reduce((sum, key) => sum + ITEM_TYPES[key].weight, 0);
        let rand = Math.random() * totalWeight;

        for (let key of keys) {
            if (rand < ITEM_TYPES[key].weight) {
                this.items.push(new DropItem(brick.x + brick.width / 2 - 14, brick.y, key));
                break;
            }
            rand -= ITEM_TYPES[key].weight;
        }
    }

    update(paddle, game, canvasHeight) {
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.update();

            // 패들 획득 검사
            if (item.checkPaddleCollision(paddle)) {
                this.applyItemEffect(item.type.id, paddle, game);
                window.soundManager.playPowerup();
                window.particleManager.addFloatingText(item.x + 14, item.y, `+${item.type.name}!`, item.type.color, 16);
                window.particleManager.addShockwave(item.x + 14, item.y, item.type.color, 35);
                this.items.splice(i, 1);
                continue;
            }

            // 화면 하단 벗어남
            if (item.y > canvasHeight) {
                this.items.splice(i, 1);
            }
        }
    }

    applyItemEffect(typeId, paddle, game) {
        switch (typeId) {
            case 'MULTI_BALL':
                game.spawnExtraBalls();
                break;
            case 'EXPAND_PADDLE':
                paddle.expand(15);
                break;
            case 'LASER':
                paddle.enableLaser(12);
                break;
            case 'FIREBALL':
                game.balls.forEach(ball => ball.setFireball(9));
                break;
            case 'SLOW':
                game.applySlowMotion(10);
                break;
            case 'SHIELD':
                game.enableBottomShield();
                break;
            case 'LIFE':
                game.addLife();
                break;
        }
    }

    draw(ctx) {
        for (let item of this.items) {
            item.draw(ctx);
        }
    }

    clear() {
        this.items = [];
    }
}

window.itemManager = new ItemManager();
