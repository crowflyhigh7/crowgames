// 캔버스 roundRect 크로스 브라우징 폴리필
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, radii) {
        let r = Array.isArray(radii) ? radii[0] : (radii || 0);
        this.beginPath();
        this.moveTo(x + r, y);
        this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r);
        this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r);
        this.closePath();
    };
}

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.width = 800;
        this.height = 650;
        this.canvas.width = this.width;
        this.canvas.height = this.height;

        // 게임 상태
        this.STATE = {
            START: 'START',
            PLAYING: 'PLAYING',
            PAUSED: 'PAUSED',
            STAGE_CLEAR: 'STAGE_CLEAR',
            GAME_OVER: 'GAME_OVER',
            VICTORY: 'VICTORY'
        };
        this.currentState = this.STATE.START;

        // 핵심 엔티티
        this.paddle = new Paddle(this.width, this.height);
        this.balls = [];
        this.bricks = [];
        this.stageName = '';

        // 게임 모드 ('neon' | 'classic')
        const savedMode = localStorage.getItem('crowbrix_mode');
        this.mode = savedMode === 'classic' ? 'classic' : 'neon';

        // 플레이어 지표
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem(this.getHighScoreKey()) || '0', 10);
        this.lives = 3;
        this.currentStage = 0;
        this.combo = 0;
        this.comboTimer = 0;

        // 1976 클래식 모드 전용 상태
        this.classicHits = 0;
        this.classicSpeedTier = 0;
        this.classicTopHit = false;

        // 특수 효과 상태
        this.hasBottomShield = false;
        this.shakeTime = 0;
        this.shakeIntensity = 0;
        this.slowMotionTimer = 0;

        // 게임 속도 및 난이도 배율 (기본 1.0x, 빠름 1.25x, 광속 1.5x)
        const savedSpeed = parseFloat(localStorage.getItem('crowbrix_speed_multiplier') || '1.0');
        this.speedMultiplier = [1.0, 1.25, 1.5].includes(savedSpeed) ? savedSpeed : 1.0;
        this.currentModalHandler = null;

        // UI 엘리먼트 캐싱
        this.dom = {
            score: document.getElementById('hudScore'),
            highScore: document.getElementById('hudHighScore'),
            lives: document.getElementById('hudLives'),
            stage: document.getElementById('hudStage'),
            combo: document.getElementById('hudCombo'),
            comboWrapper: document.getElementById('hudComboWrapper'),
            modalOverlay: document.getElementById('modalOverlay'),
            modalTitle: document.getElementById('modalTitle'),
            modalSubtitle: document.getElementById('modalSubtitle'),
            modalBtn: document.getElementById('modalBtn'),
            soundToggle: document.getElementById('soundToggle'),
            speedToggle: document.getElementById('speedToggle'),
            modeSwitch: document.getElementById('modeSwitch'),
            modeSwitchOpts: document.querySelectorAll('#modeSwitch .mode-switch-opt'),
            modalModeSelector: document.getElementById('modalModeSelector'),
            modalModeTabs: document.querySelectorAll('#modalModeSelector .modal-mode-tab'),
            launchGuideText: document.getElementById('launchGuideText')
        };

        this.initEvents();
        this.applyMode(this.mode, false);
        this.updateSpeedButtonUI();
        this.showStartModal();

        // 메인 루프 시작
        this.lastTime = performance.now();
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    isClassic() {
        return this.mode === 'classic';
    }

    getHighScoreKey() {
        return this.isClassic() ? 'crowbrix_classic_highscore' : 'crowbrix_highscore';
    }

    showStartModal() {
        if (this.isClassic()) {
            this.showModal(
                'BREAKOUT 1976',
                '1976 흑백 아케이드 클래식 모드!<br>아이템 없이 실력으로 돌파하세요. (천장 도달 시 패들 축소)',
                'INSERT COIN / START',
                () => {
                    this.startGame();
                },
                true
            );
        } else {
            this.showModal('CROW BRIX', '클릭하거나 [SPACE] 키를 눌러 시작하세요!', '게임 시작', () => {
                this.startGame();
            }, true);
        }
    }

    applyMode(mode, resetToStart = false) {
        this.mode = mode === 'classic' ? 'classic' : 'neon';
        localStorage.setItem('crowbrix_mode', this.mode);

        document.body.classList.toggle('classic-mode', this.isClassic());
        window.soundManager.setClassicMode(this.isClassic());
        if (window.leaderboardManager) {
            window.leaderboardManager.setMode(this.mode);
        }

        if (this.dom.modeSwitch) {
            this.dom.modeSwitch.dataset.mode = this.mode;
        }
        if (this.dom.modeSwitchOpts) {
            this.dom.modeSwitchOpts.forEach((btn) => {
                const isActive = btn.dataset.mode === this.mode;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
            });
        }
        if (this.dom.modalModeTabs) {
            this.dom.modalModeTabs.forEach((tab) => {
                const isActive = tab.dataset.mode === this.mode;
                tab.classList.toggle('active', isActive);
                tab.setAttribute('aria-pressed', isActive ? 'true' : 'false');
            });
        }

        if (this.dom.launchGuideText) {
            this.dom.launchGuideText.textContent = this.isClassic() ? '공 발사' : '공 발사 / 레이저';
        }

        this.highScore = parseInt(localStorage.getItem(this.getHighScoreKey()) || '0', 10);

        if (resetToStart) {
            this.currentState = this.STATE.START;
            this.score = 0;
            this.lives = 3;
            this.currentStage = 0;
            this.combo = 0;
            this.hasBottomShield = false;
            this.classicHits = 0;
            this.classicSpeedTier = 0;
            this.classicTopHit = false;
            this.paddle.reset();
            this.bricks = [];
            this.balls = [];
            window.itemManager.clear();
            window.particleManager.clear();
            this.showStartModal();
        }

        this.updateHUD();
        this.updateSpeedButtonUI();
    }

    // 모달 팝업 표시
    showModal(title, subtitle, btnText, callback, showModeSelector = false) {
        if (this.currentModalHandler) {
            this.dom.modalBtn.removeEventListener('click', this.currentModalHandler);
            this.currentModalHandler = null;
        }

        this.dom.modalTitle.textContent = title;
        this.dom.modalSubtitle.innerHTML = subtitle;
        this.dom.modalBtn.textContent = btnText;
        if (this.dom.modalModeSelector) {
            this.dom.modalModeSelector.classList.toggle('hidden', !showModeSelector);
        }
        this.dom.modalOverlay.classList.remove('hidden');

        const onClick = () => {
            this.dom.modalOverlay.classList.add('hidden');
            this.dom.modalBtn.removeEventListener('click', onClick);
            this.currentModalHandler = null;
            if (callback) callback();
        };
        this.currentModalHandler = onClick;
        this.dom.modalBtn.addEventListener('click', onClick);
    }

    hideModal() {
        this.dom.modalOverlay.classList.add('hidden');
    }

    // 새 게임 시작
    startGame() {
        this.score = 0;
        this.lives = 3;
        this.currentStage = 0;
        this.combo = 0;
        this.hasBottomShield = false;
        this.hideModal();
        this.loadStage(this.currentStage);
        this.currentState = this.STATE.PLAYING;
    }

    // 스테이지 로드
    loadStage(stageIndex) {
        const levelData = this.isClassic()
            ? window.levelManager.createClassicBricks(stageIndex, this.width)
            : window.levelManager.createBricks(stageIndex, this.width);
        this.bricks = levelData.bricks;
        this.stageName = levelData.name;
        this.hasBottomShield = false;
        this.classicHits = 0;
        this.classicSpeedTier = 0;
        this.classicTopHit = false;

        // 패들 및 공 초기화
        this.paddle.reset();
        this.resetBalls();

        window.itemManager.clear();
        window.particleManager.clear();

        this.updateHUD();
    }

    // 스테이지별 기본 속도 계산 (스테이지가 올라갈수록 공 속도 증가)
    getStageBaseSpeed(stageIndex = this.currentStage) {
        if (this.isClassic()) {
            const classicBase = 7.2 + Math.min(stageIndex, 6) * 0.45;
            return classicBase * (this.speedMultiplier || 1.0);
        }
        // 스테이지 1: 10.0, 스테이지당 0.8씩 증가 (10.0, 10.8, 11.6, 12.4, 13.2)
        const base = 10.0 + stageIndex * 0.8;
        return base * (this.speedMultiplier || 1.0);
    }

    // 속도 모드 토글 (1.0x -> 1.25x -> 1.5x)
    toggleSpeedMultiplier() {
        const speeds = [1.0, 1.25, 1.5];
        const currentIndex = speeds.indexOf(this.speedMultiplier);
        const nextIndex = (currentIndex + 1) % speeds.length;
        this.speedMultiplier = speeds[nextIndex];
        localStorage.setItem('crowbrix_speed_multiplier', this.speedMultiplier.toString());
        this.updateSpeedButtonUI();

        // 현재 활성화된 공 속도 즉시 갱신
        const newStageSpeed = this.getStageBaseSpeed(this.currentStage);
        if (this.isClassic()) {
            const tierFactor = [1.0, 1.18, 1.36, 1.54][this.classicSpeedTier] || 1.0;
            this.balls.forEach(ball => {
                ball.baseSpeed = newStageSpeed;
                ball.speed = newStageSpeed * tierFactor;
                ball.normalizeSpeed();
            });
            window.soundManager.playPaddleHit(0);
            return;
        }

        this.balls.forEach(ball => {
            ball.setBaseSpeed(newStageSpeed);
        });

        const speedLabel = this.speedMultiplier === 1.0 ? '기본 (1.0x)' : (this.speedMultiplier === 1.25 ? '빠름 (1.25x)' : '광속 (1.5x)');
        const bonusPercent = Math.round((this.getScoreMultiplier() - 1) * 100);
        const bonusText = bonusPercent > 0 ? ` (점수 +${bonusPercent}%)` : '';
        window.particleManager.addFloatingText(this.width / 2, this.height / 2, `⚡ 속도: ${speedLabel}${bonusText}`, '#00f2fe', 20);
        window.soundManager.playPowerup();
    }

    // 난이도(속도)에 따른 추가 점수 배율
    getScoreMultiplier() {
        if (this.speedMultiplier === 1.5) return 1.5;
        if (this.speedMultiplier === 1.25) return 1.2;
        return 1.0;
    }

    // HUD 속도 조절 버튼 UI 스타일 및 툴팁 갱신
    updateSpeedButtonUI() {
        if (!this.dom.speedToggle) return;
        const formatted = this.speedMultiplier.toFixed(this.speedMultiplier % 1 === 0 ? 1 : 2);
        this.dom.speedToggle.textContent = this.isClassic() ? `SPD ${formatted}x` : `⚡ ${formatted}x`;

        if (this.isClassic()) {
            this.dom.speedToggle.style.color = '';
            this.dom.speedToggle.style.borderColor = '';
            this.dom.speedToggle.style.boxShadow = '';
            this.dom.speedToggle.title = `게임 속도: ${formatted}x`;
            return;
        }

        if (this.speedMultiplier === 1.5) {
            this.dom.speedToggle.style.color = '#ff0055';
            this.dom.speedToggle.style.borderColor = '#ff0055';
            this.dom.speedToggle.style.boxShadow = '0 0 12px rgba(255, 0, 85, 0.5)';
            this.dom.speedToggle.title = '게임 속도: 광속 (1.5x) - 점수 보너스 +50%';
        } else if (this.speedMultiplier === 1.25) {
            this.dom.speedToggle.style.color = '#ff9900';
            this.dom.speedToggle.style.borderColor = '#ff9900';
            this.dom.speedToggle.style.boxShadow = '0 0 12px rgba(255, 153, 0, 0.4)';
            this.dom.speedToggle.title = '게임 속도: 빠름 (1.25x) - 점수 보너스 +20%';
        } else {
            this.dom.speedToggle.style.color = 'var(--primary-neon)';
            this.dom.speedToggle.style.borderColor = 'rgba(0, 242, 254, 0.4)';
            this.dom.speedToggle.style.boxShadow = '0 0 10px rgba(0, 242, 254, 0.15)';
            this.dom.speedToggle.title = '게임 속도: 기본 (1.0x)';
        }
    }

    resetBalls() {
        this.balls = [];
        if (this.isClassic()) {
            this.paddle.restoreClassicWidth();
            this.classicSpeedTier = 0;
        }
        const stageSpeed = this.getStageBaseSpeed(this.currentStage);
        const ball = new Ball(this.paddle.x + this.paddle.width / 2, this.paddle.y - 9, 8, stageSpeed);
        ball.stickToPaddle(this.paddle.x, this.paddle.width, this.paddle.y);
        this.balls.push(ball);
    }

    // 추가 볼 소환 (멀티볼 아이템)
    spawnExtraBalls() {
        const stageSpeed = this.getStageBaseSpeed(this.currentStage);
        const mainBall = this.balls[0] || { x: this.paddle.x + this.paddle.width / 2, y: this.paddle.y - 10, speed: stageSpeed, baseSpeed: stageSpeed, maxSpeed: stageSpeed + 5.0 };
        
        for (let i = 0; i < 2; i++) {
            const ball = new Ball(mainBall.x, mainBall.y, 8, mainBall.baseSpeed);
            ball.isStuck = false;
            ball.speed = mainBall.speed;
            ball.maxSpeed = mainBall.maxSpeed;
            const angle = -Math.PI / 2 + (i === 0 ? -0.5 : 0.5) + (Math.random() - 0.5) * 0.2;
            ball.vx = Math.cos(angle) * ball.speed;
            ball.vy = Math.sin(angle) * ball.speed;
            if (mainBall.isFireball) ball.setFireball(mainBall.fireballTimer);
            this.balls.push(ball);
        }
    }

    // 슬로우 모션 적용
    applySlowMotion(duration = 10) {
        this.slowMotionTimer = duration;
        this.balls.forEach(b => {
            b.speed = Math.max(6.5, b.speed * 0.65);
            b.normalizeSpeed();
        });
    }

    // 바닥 쉴드 생성
    enableBottomShield() {
        this.hasBottomShield = true;
    }

    // 라이프 증가
    addLife() {
        this.lives++;
        this.updateHUD();
        window.particleManager.addFloatingText(this.width / 2, this.height - 80, '❤️ LIFE +1!', '#ff416c', 22);
    }

    // 화면 흔들림 효과
    triggerScreenShake(intensity = 8, duration = 12) {
        this.shakeIntensity = intensity;
        this.shakeTime = duration;
    }

    // 사용자 입력 리스너 초기화
    initEvents() {
        // 마우스 이동
        window.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.width / rect.width;
            const clientX = (e.clientX - rect.left) * scaleX;
            this.paddle.useMouse = true;
            this.paddle.mouseX = clientX;
        });

        // 클릭
        this.canvas.addEventListener('mousedown', (e) => {
            window.soundManager.init();
            if (this.currentState === this.STATE.PLAYING) {
                const rankModal = document.getElementById('rankModalOverlay');
                if (rankModal && !rankModal.classList.contains('hidden')) return;

                // 부착된 공 발사
                this.balls.forEach(b => {
                    if (b.isStuck) b.launch();
                });
                // 레이저 발사
                if (this.paddle.hasLaser) {
                    this.paddle.shootLaser();
                }
            }
        });

        // 터치 조작
        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                const rect = this.canvas.getBoundingClientRect();
                const scaleX = this.width / rect.width;
                const clientX = (e.touches[0].clientX - rect.left) * scaleX;
                this.paddle.useMouse = true;
                this.paddle.mouseX = clientX;
            }
            e.preventDefault();
        }, { passive: false });

        this.canvas.addEventListener('touchstart', (e) => {
            window.soundManager.init();
            if (this.currentState === this.STATE.PLAYING) {
                const rankModal = document.getElementById('rankModalOverlay');
                if (rankModal && !rankModal.classList.contains('hidden')) return;

                this.balls.forEach(b => {
                    if (b.isStuck) b.launch();
                });
                if (this.paddle.hasLaser) {
                    this.paddle.shootLaser();
                }
            }
        });

        // 키보드 조작
        window.addEventListener('keydown', (e) => {
            // 링크나 모드 선택 UI 요소에 포커스가 있을 때는 게임 단축키 무시
            if (e.target instanceof Element && (e.target.closest('a') || e.target.closest('.mode-switch') || e.target.closest('.modal-mode-selector'))) {
                return;
            }

            // 인풋 입력 필드에 포커스가 있을 때는 게임 단축키 무시
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
                return;
            }

            // 랭킹 등록 모달이 열려 있을 때는 단축키 무시
            const rankModal = document.getElementById('rankModalOverlay');
            if (rankModal && !rankModal.classList.contains('hidden')) {
                return;
            }

            window.soundManager.init();

            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                this.paddle.useMouse = false;
                this.paddle.moveLeft = true;
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                this.paddle.useMouse = false;
                this.paddle.moveRight = true;
            } else if (e.code === 'Space' || e.code === 'Enter') {
                if (!this.dom.modalOverlay.classList.contains('hidden')) {
                    this.dom.modalBtn.click();
                } else if (this.currentState === this.STATE.PLAYING) {
                    let launched = false;
                    this.balls.forEach(b => {
                        if (b.isStuck) {
                            b.launch();
                            launched = true;
                        }
                    });
                    if (!launched && this.paddle.hasLaser) {
                        this.paddle.shootLaser();
                    }
                }
                e.preventDefault();
            } else if (e.code === 'KeyP' || e.code === 'Escape') {
                this.togglePause();
                e.preventDefault();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
                return;
            }
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                this.paddle.moveLeft = false;
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                this.paddle.moveRight = false;
            }
        });

        // 사운드 토글 버튼
        if (this.dom.soundToggle) {
            this.dom.soundToggle.addEventListener('click', () => {
                const muted = window.soundManager.toggleMute();
                this.dom.soundToggle.textContent = muted ? '🔇' : '🔊';
            });
        }

        // 속도 모드 토글 버튼
        if (this.dom.speedToggle) {
            this.dom.speedToggle.addEventListener('click', () => {
                window.soundManager.init();
                this.toggleSpeedMultiplier();
            });
        }

        // 모드 전환 스위치 (HUD 슬라이드 스위치 & 모달 탭)
        const handleModeSelect = (btn) => {
            window.soundManager.init();
            const nextMode = btn.dataset.mode === 'classic' ? 'classic' : 'neon';
            if (nextMode !== this.mode) {
                this.applyMode(nextMode, true);
            }
        };

        if (this.dom.modeSwitchOpts) {
            this.dom.modeSwitchOpts.forEach((btn) => {
                btn.addEventListener('click', () => handleModeSelect(btn));
            });
        }
        if (this.dom.modalModeTabs) {
            this.dom.modalModeTabs.forEach((tab) => {
                tab.addEventListener('click', () => handleModeSelect(tab));
            });
        }
    }

    togglePause() {
        if (this.currentState === this.STATE.PLAYING) {
            this.currentState = this.STATE.PAUSED;
            this.showModal('일시정지 (PAUSE)', '계속하려면 [P] 키나 아래 버튼을 누르세요.', '계속하기', () => {
                this.currentState = this.STATE.PLAYING;
            });
        } else if (this.currentState === this.STATE.PAUSED) {
            this.currentState = this.STATE.PLAYING;
            this.hideModal();
        }
    }

    updateHUD() {
        this.dom.score.textContent = this.score.toLocaleString();
        this.dom.highScore.textContent = this.highScore.toLocaleString();
        if (this.isClassic()) {
            this.dom.lives.textContent = '■ '.repeat(Math.max(0, this.lives)).trim() || '-';
            this.dom.stage.textContent = `SCREEN ${this.currentStage + 1}`;
            this.dom.comboWrapper.style.display = 'none';
            return;
        }

        this.dom.lives.textContent = '❤️'.repeat(Math.max(0, this.lives));
        this.dom.stage.textContent = `STAGE ${this.currentStage + 1}`;

        if (this.combo > 1) {
            this.dom.comboWrapper.style.display = 'inline-block';
            this.dom.combo.textContent = `x${this.combo}`;
        } else {
            this.dom.comboWrapper.style.display = 'none';
        }
    }

    // 메인 물리 & 로직 업데이트
    update(dt) {
        if (this.currentState !== this.STATE.PLAYING) return;

        // 슬로우 모션 관리
        if (this.slowMotionTimer > 0) {
            this.slowMotionTimer -= dt / 60;
            if (this.slowMotionTimer <= 0) {
                const stageSpeed = this.getStageBaseSpeed(this.currentStage);
                this.balls.forEach(b => {
                    b.speed = Math.max(b.speed, stageSpeed);
                    b.normalizeSpeed();
                });
            }
        }

        // 콤보 타이머
        if (this.combo > 0) {
            this.comboTimer -= dt / 60;
            if (this.comboTimer <= 0) {
                this.combo = 0;
                this.updateHUD();
            }
        }

        // 화면 흔들림 감쇠
        if (this.shakeTime > 0) {
            this.shakeTime -= dt;
        }

        // 패들 갱신
        this.paddle.update(dt);

        // 공 위치 갱신 및 패들 부착 공 따라가기
        for (let ball of this.balls) {
            if (ball.isStuck) {
                ball.stickToPaddle(this.paddle.x, this.paddle.width, this.paddle.y);
            } else {
                ball.update(dt, this.isClassic());
            }
        }

        // 벽돌 상태 갱신
        for (let brick of this.bricks) {
            brick.update(dt);
        }

        // 네온 모드 전용 아이템 & 파티클 갱신
        if (!this.isClassic()) {
            window.itemManager.update(this.paddle, this, this.height);
            window.particleManager.update();
        }

        // 공 충돌 검사
        this.handleBallCollisions();

        // 레이저 총알 충돌 검사 (네온 모드 전용)
        if (!this.isClassic()) {
            this.handleLaserCollisions();
        }

        // 공 소실 및 바닥 충돌 처리
        this.handleBallLoss();

        // 스테이지 클리어 검사
        this.checkStageClear();
    }

    // 공-벽돌 및 공-패들 충돌 처리
    handleBallCollisions() {
        const classic = this.isClassic();
        for (let ball of this.balls) {
            if (ball.isStuck) continue;

            // 벽 충돌
            ball.checkWallCollision(this.width, this.height, classic);
            if (classic && ball.hitTopWallThisFrame) {
                this.classicTopHit = true;
                this.paddle.shrinkClassic();
            }

            // 패들 충돌
            if (ball.checkPaddleCollision(this.paddle, classic)) {
                // 패들에 닿으면 콤보 리셋
                if (!classic) {
                    this.combo = 0;
                    this.updateHUD();
                }
            }

            // 벽돌 충돌 (AABB vs 원형 충돌)
            for (let brick of this.bricks) {
                if (brick.destroyed) continue;

                // 공과 벽돌의 가장 가까운 지점 계산
                const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
                const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));

                const distX = ball.x - closestX;
                const distY = ball.y - closestY;
                const distSq = distX * distX + distY * distY;

                if (distSq < ball.radius * ball.radius) {
                    // 충돌 발생!
                    const wasDestroyed = brick.hit(1, ball.isFireball);

                    // 반사 벡터 계산 (파이어볼은 튕기지 않고 관통!)
                    if (!ball.isFireball) {
                        const overlapLeft = (ball.x + ball.radius) - brick.x;
                        const overlapRight = (brick.x + brick.width) - (ball.x - ball.radius);
                        const overlapTop = (ball.y + ball.radius) - brick.y;
                        const overlapBottom = (brick.y + brick.height) - (ball.y - ball.radius);

                        const minOverlapX = Math.min(overlapLeft, overlapRight);
                        const minOverlapY = Math.min(overlapTop, overlapBottom);

                        if (minOverlapX < minOverlapY) {
                            ball.vx = -ball.vx;
                            ball.x += (ball.vx > 0 ? 1 : -1) * (minOverlapX * 0.5);
                        } else {
                            ball.vy = -ball.vy;
                            ball.y += (ball.vy > 0 ? 1 : -1) * (minOverlapY * 0.5);
                        }
                        ball.normalizeSpeed();
                    }

                    // 벽돌 파괴 시 보상 및 연출
                    if (wasDestroyed) {
                        this.onBrickDestroyed(brick);
                    }
                    break; // 프레임당 한 공은 하나의 벽돌과만 기본 충돌
                }
            }
        }
    }

    // 레이저와 벽돌 충돌
    handleLaserCollisions() {
        for (let i = this.paddle.bullets.length - 1; i >= 0; i--) {
            const bullet = this.paddle.bullets[i];
            let bulletHit = false;

            for (let brick of this.bricks) {
                if (brick.destroyed) continue;

                if (
                    bullet.x > brick.x &&
                    bullet.x < brick.x + brick.width &&
                    bullet.y > brick.y &&
                    bullet.y < brick.y + brick.height
                ) {
                    bulletHit = true;
                    const destroyed = brick.hit(1);
                    window.particleManager.addSparks(bullet.x, bullet.y, '#ff0055', 6);
                    if (destroyed) {
                        this.onBrickDestroyed(brick);
                    }
                    break;
                }
            }

            if (bulletHit) {
                this.paddle.bullets.splice(i, 1);
            }
        }
    }

    // 벽돌 파괴 이벤트 핸들러
    onBrickDestroyed(brick) {
        if (this.isClassic()) {
            this.score += brick.points;
            if (this.score > this.highScore) {
                this.highScore = this.score;
                localStorage.setItem(this.getHighScoreKey(), this.highScore.toString());
            }
            this.updateHUD();
            window.soundManager.playBrickBreak(1, brick.rowIndex);

            // 1976 Breakout 가속 규칙 (4타, 12타, 상단 4줄 돌파 시 속도 단계 상승)
            this.classicHits++;
            let targetTier = 0;
            if (brick.rowIndex <= 3) {
                targetTier = 3;
            } else if (this.classicHits >= 12) {
                targetTier = 2;
            } else if (this.classicHits >= 4) {
                targetTier = 1;
            }

            if (targetTier > this.classicSpeedTier) {
                this.classicSpeedTier = targetTier;
                const factor = [1.0, 1.18, 1.36, 1.54][targetTier];
                const newSpeed = this.getStageBaseSpeed(this.currentStage) * factor;
                this.balls.forEach(b => {
                    b.speed = newSpeed;
                    b.normalizeSpeed();
                });
            }
            return;
        }

        this.combo++;
        this.comboTimer = 2.4; // 2.4초 내에 다음 벽돌 파괴 시 콤보 유지

        const comboMultiplier = Math.min(this.combo, 10);
        const scoreMultiplier = this.getScoreMultiplier();
        const earnedScore = Math.round(brick.points * comboMultiplier * scoreMultiplier);
        this.score += earnedScore;

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem(this.getHighScoreKey(), this.highScore.toString());
        }

        this.updateHUD();

        // 효과음 및 시각 연출
        window.soundManager.playBrickBreak(this.combo);
        window.particleManager.addBrickDebris(brick.x, brick.y, brick.width, brick.height, brick.color, 16);
        window.particleManager.addFloatingText(
            brick.x + brick.width / 2,
            brick.y + brick.height / 2,
            `+${earnedScore}${this.combo > 1 ? ` (x${this.combo})` : ''}`,
            brick.color,
            14 + Math.min(this.combo, 8)
        );

        // 아이템 드롭 시도
        window.itemManager.tryDropItem(brick);

        // 폭탄 벽돌 폭발 처리
        if (brick.isBomb) {
            this.detonateBomb(brick);
        }
    }

    // 폭탄 벽돌 연쇄 폭발
    detonateBomb(bombBrick) {
        window.soundManager.playExplosion();
        this.triggerScreenShake(12, 16);
        window.particleManager.addExplosion(bombBrick.x + bombBrick.width / 2, bombBrick.y + bombBrick.height / 2);

        const blastRadius = 110;
        const bx = bombBrick.x + bombBrick.width / 2;
        const by = bombBrick.y + bombBrick.height / 2;

        for (let target of this.bricks) {
            if (target.destroyed || target === bombBrick) continue;
            
            const tx = target.x + target.width / 2;
            const ty = target.y + target.height / 2;
            const dist = Math.hypot(tx - bx, ty - by);

            if (dist < blastRadius) {
                const wasDestroyed = target.hit(2, true); // 폭발은 강철도 파괴 가능!
                if (wasDestroyed) {
                    this.onBrickDestroyed(target);
                }
            }
        }
    }

    // 공 소실 및 바닥 방어막 처리
    handleBallLoss() {
        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];

            if (ball.y - ball.radius > this.height) {
                // 바닥 쉴드가 있는 경우
                if (this.hasBottomShield) {
                    this.hasBottomShield = false;
                    ball.y = this.height - ball.radius - 2;
                    ball.vy = -Math.abs(ball.vy);
                    window.soundManager.playShieldHit();
                    window.particleManager.addShockwave(ball.x, this.height - 5, '#38f9d7', 60);
                    window.particleManager.addFloatingText(ball.x, this.height - 40, 'SHIELD SAVED!', '#38f9d7', 18);
                    continue;
                }

                // 공 삭제
                this.balls.splice(i, 1);
            }
        }

        // 화면에 공이 하나도 없으면 라이프 감소
        if (this.balls.length === 0) {
            this.lives--;
            this.combo = 0;
            this.updateHUD();
            window.soundManager.playBallLost();

            if (this.lives > 0) {
                this.resetBalls();
            } else {
                this.onGameOver();
            }
        }
    }

    // 스테이지 클리어 확인
    checkStageClear() {
        // 부술 수 있는 벽돌이 남아있는지 확인
        const remaining = this.bricks.filter(b => !b.destroyed && !b.isSteel);
        if (remaining.length === 0) {
            this.currentState = this.STATE.STAGE_CLEAR;
            window.soundManager.playStageClear();

            if (this.isClassic()) {
                this.showModal(
                    `SCREEN ${this.currentStage + 1} CLEAR!`,
                    `모든 벽돌을 돌파했습니다!<br>현재 점수: <b>${this.score.toLocaleString()}</b>`,
                    'NEXT SCREEN',
                    () => {
                        this.currentStage++;
                        this.loadStage(this.currentStage);
                        this.currentState = this.STATE.PLAYING;
                    }
                );
                return;
            }

            this.triggerScreenShake(6, 20);

            if (this.currentStage + 1 < window.levelManager.levels.length) {
                this.showModal('STAGE CLEAR!', `훌륭합니다! 스테이지 ${this.currentStage + 1}을(를) 정복했습니다.<br>점수: <b>${this.score}</b>`, '다음 스테이지', () => {
                    this.currentStage++;
                    this.loadStage(this.currentStage);
                    this.currentState = this.STATE.PLAYING;
                });
            } else {
                // 모든 스테이지 정복 (최종 승리)
                this.currentState = this.STATE.VICTORY;
                const showVictoryModal = (rankResult = null) => {
                    let rankInfoHtml = '';
                    if (rankResult && rankResult.rank) {
                        rankInfoHtml = `<br><span style="color:#ffd700; font-weight:800; text-shadow:0 0 10px rgba(255,215,0,0.5);">🏆 TOP 50 랭킹 [${rankResult.rank}위] 등록 완료!</span>`;
                    }
                    this.showModal(
                        '🎉 ALL CLEAR! 🎉',
                        `전설적인 기록을 세웠습니다!<br>최종 점수: <b>${this.score.toLocaleString()}</b>${rankInfoHtml}`,
                        '처음부터 다시하기',
                        () => {
                            this.startGame();
                        },
                        true
                    );
                };

                if (window.leaderboardManager && window.leaderboardManager.isEligible(this.score)) {
                    window.leaderboardManager.showRegisterModal(this.score, (result) => {
                        showVictoryModal(result);
                    });
                } else {
                    showVictoryModal(null);
                }
            }
        }
    }

    // 게임 오버
    onGameOver() {
        this.currentState = this.STATE.GAME_OVER;
        window.soundManager.playGameOver();

        const showGameOverModal = (rankResult = null) => {
            let rankInfoHtml = '';
            if (rankResult && rankResult.rank) {
                rankInfoHtml = `<br><span style="color:#ffd700; font-weight:800; text-shadow:0 0 10px rgba(255,215,0,0.5);">🏆 TOP 50 랭킹 [${rankResult.rank}위] 등록 완료!</span>`;
            }
            this.showModal(
                'GAME OVER',
                `아쉽게도 공을 모두 놓쳤습니다.<br>최종 점수: <b>${this.score.toLocaleString()}</b> (최고: ${this.highScore.toLocaleString()})${rankInfoHtml}`,
                '다시 도전하기',
                () => {
                    this.startGame();
                },
                true
            );
        };

        if (window.leaderboardManager && window.leaderboardManager.isEligible(this.score)) {
            window.leaderboardManager.showRegisterModal(this.score, (result) => {
                showGameOverModal(result);
            });
        } else {
            showGameOverModal(null);
        }
    }

    // 렌더링
    draw() {
        this.ctx.save();

        const classic = this.isClassic();

        // 화면 흔들림 적용 (네온 모드 전용)
        if (!classic && this.shakeTime > 0) {
            const rx = (Math.random() - 0.5) * this.shakeIntensity;
            const ry = (Math.random() - 0.5) * this.shakeIntensity;
            this.ctx.translate(rx, ry);
        }

        // 배경 지우기
        this.ctx.clearRect(0, 0, this.width, this.height);

        // 배경 렌더링
        this.drawBackground();

        // 바닥 쉴드 표시 (네온 모드 전용)
        if (!classic && this.hasBottomShield) {
            this.drawBottomShield();
        }

        // 벽돌 렌더링
        for (let brick of this.bricks) {
            brick.draw(this.ctx, classic);
        }

        // 아이템 렌더링 (네온 모드 전용)
        if (!classic) {
            window.itemManager.draw(this.ctx);
        }

        // 패들 렌더링
        this.paddle.draw(this.ctx, classic);

        // 공 렌더링
        for (let ball of this.balls) {
            ball.draw(this.ctx, classic);
        }

        // 파티클 & 플로팅 텍스트 (네온 모드 전용)
        if (!classic) {
            window.particleManager.draw(this.ctx);
        }

        this.ctx.restore();
    }

    drawBackground() {
        this.ctx.save();
        if (this.isClassic()) {
            this.ctx.fillStyle = '#000000';
            this.ctx.fillRect(0, 0, this.width, this.height);

            // 1976 아케이드 상/좌/우 흰색 벽 프레임
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 6;
            this.ctx.beginPath();
            this.ctx.moveTo(3, this.height);
            this.ctx.lineTo(3, 3);
            this.ctx.lineTo(this.width - 3, 3);
            this.ctx.lineTo(this.width - 3, this.height);
            this.ctx.stroke();
            this.ctx.restore();
            return;
        }

        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        this.ctx.lineWidth = 1;
        
        const gridSize = 40;
        for (let x = 0; x < this.width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }
        for (let y = 0; y < this.height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }
        this.ctx.restore();
    }

    drawBottomShield() {
        this.ctx.save();
        this.ctx.strokeStyle = '#38f9d7';
        this.ctx.lineWidth = 4;
        this.ctx.shadowColor = '#38f9d7';
        this.ctx.shadowBlur = 12;
        this.ctx.setLineDash([12, 6]);
        this.ctx.beginPath();
        this.ctx.moveTo(0, this.height - 4);
        this.ctx.lineTo(this.width, this.height - 4);
        this.ctx.stroke();
        this.ctx.restore();
    }

    gameLoop(currentTime) {
        const dt = Math.min((currentTime - this.lastTime) / (1000 / 60), 2.5);
        this.lastTime = currentTime;

        this.update(dt);
        this.draw();

        requestAnimationFrame((time) => this.gameLoop(time));
    }
}

// 게임 인스턴스 시작
window.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});
