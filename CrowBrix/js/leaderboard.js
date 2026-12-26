/**
 * CrowBrix - 50위 랭킹(순위표) 관리자 모듈
 */
class LeaderboardManager {
    constructor() {
        this.STORAGE_KEY_NEON = 'crowbrix_leaderboard_top50';
        this.STORAGE_KEY_CLASSIC = 'crowbrix_classic_leaderboard_top50';
        this.mode = localStorage.getItem('crowbrix_mode') === 'classic' ? 'classic' : 'neon';
        this.MAX_ENTRIES = 50;

        // 사이드바 및 모달 DOM 캐싱
        this.sidebar = document.getElementById('leaderboardSidebar');
        this.sidebarTitle = this.sidebar ? this.sidebar.querySelector('.sidebar-title') : null;
        this.toggleBtn = document.getElementById('leaderboardToggleBtn');
        this.closeBtn = document.getElementById('leaderboardCloseBtn');
        this.bottomCloseBtn = document.getElementById('leaderboardBottomCloseBtn');
        this.clearBtn = document.getElementById('leaderboardClearBtn');
        this.tableBody = document.getElementById('leaderboardTableBody');
        this.emptyState = document.getElementById('leaderboardEmptyState');
        this.totalCountBadge = document.getElementById('leaderboardTotalCount');

        // 등록 모달 DOM
        this.rankModal = document.getElementById('rankModalOverlay');
        this.rankScoreDisplay = document.getElementById('rankScoreDisplay');
        this.rankDateDisplay = document.getElementById('rankDateDisplay');
        this.rankBadgeDisplay = document.getElementById('rankBadgeDisplay');
        this.rankNameInput = document.getElementById('rankNameInput');
        this.rankSubmitBtn = document.getElementById('rankSubmitBtn');
        this.rankSkipBtn = document.getElementById('rankSkipBtn');

        this.initEvents();
        this.setMode(this.mode);
    }

    getStorageKey() {
        return this.mode === 'classic' ? this.STORAGE_KEY_CLASSIC : this.STORAGE_KEY_NEON;
    }

    setMode(mode) {
        this.mode = mode === 'classic' ? 'classic' : 'neon';
        if (this.sidebarTitle) {
            this.sidebarTitle.textContent = this.mode === 'classic' ? '■ 1976 CLASSIC TOP 50' : '🏆 명예의 전당';
        }
        this.renderTable();
    }

    // 기본 초기 랭킹 (첫 실행 시 썰렁하지 않도록 기본 아케이드 챔피언 데이터 5개 제공, 언제든 초기화 가능)
    getInitialDefaultScores() {
        const baseDate = new Date();
        const formatDateOffset = (minutesAgo) => {
            const d = new Date(baseDate.getTime() - minutesAgo * 60 * 1000);
            return this.formatDate(d);
        };

        if (this.mode === 'classic') {
            return [
                { id: 'c-init-1', name: 'ATARI_76', score: 896, date: formatDateOffset(180), timestamp: Date.now() - 180 * 60000 },
                { id: 'c-init-2', name: 'WOZ_1976', score: 640, date: formatDateOffset(360), timestamp: Date.now() - 360 * 60000 },
                { id: 'c-init-3', name: 'JOBS_ARC', score: 448, date: formatDateOffset(720), timestamp: Date.now() - 720 * 60000 },
                { id: 'c-init-4', name: 'PONG_PRO', score: 280, date: formatDateOffset(1440), timestamp: Date.now() - 1440 * 60000 },
                { id: 'c-init-5', name: 'CRT_8BIT', score: 150, date: formatDateOffset(2880), timestamp: Date.now() - 2880 * 60000 }
            ];
        }

        return [
            { id: 'init-1', name: 'CROW_KING', score: 12500, date: formatDateOffset(180), timestamp: Date.now() - 180 * 60000 },
            { id: 'init-2', name: 'NEON_BLASTER', score: 9800, date: formatDateOffset(360), timestamp: Date.now() - 360 * 60000 },
            { id: 'init-3', name: 'CYBER_ACE', score: 7200, date: formatDateOffset(720), timestamp: Date.now() - 720 * 60000 },
            { id: 'init-4', name: 'PIXEL_HERO', score: 5400, date: formatDateOffset(1440), timestamp: Date.now() - 1440 * 60000 },
            { id: 'init-5', name: 'RETRO_RUNNER', score: 3800, date: formatDateOffset(2880), timestamp: Date.now() - 2880 * 60000 }
        ];
    }

    // 로컬스토리지에서 랭킹 불러오기
    getScores() {
        try {
            const raw = localStorage.getItem(this.getStorageKey());
            if (!raw) {
                const initial = this.getInitialDefaultScores();
                this.saveScores(initial);
                return initial;
            }
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed;
            }
        } catch (e) {
            console.error('Failed to load leaderboard:', e);
        }
        return [];
    }

    // 로컬스토리지에 저장
    saveScores(scores) {
        try {
            localStorage.setItem(this.getStorageKey(), JSON.stringify(scores.slice(0, this.MAX_ENTRIES)));
        } catch (e) {
            console.error('Failed to save leaderboard:', e);
        }
    }

    // 'YYYY년 MM월 DD일 HH:mm:ss' 포맷터 (년월일 시분초)
    formatDate(dateObj = new Date()) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        const hh = String(dateObj.getHours()).padStart(2, '0');
        const mm = String(dateObj.getMinutes()).padStart(2, '0');
        const ss = String(dateObj.getSeconds()).padStart(2, '0');
        return `${y}년 ${m}월 ${d}일 ${hh}:${mm}:${ss}`;
    }

    // 50위 안에 들 수 있는 점수인지 판정
    isEligible(score) {
        if (!score || score <= 0) return false;
        const scores = this.getScores();
        if (scores.length < this.MAX_ENTRIES) return true;
        // 50번째 점수보다 크면 진입 가능
        return score > scores[scores.length - 1].score;
    }

    // 현재 점수가 등록될 경우 예상 순위 (1 ~ 50)
    getEstimatedRank(score) {
        const scores = this.getScores();
        let rank = 1;
        for (const entry of scores) {
            if (score <= entry.score) {
                rank++;
            } else {
                break;
            }
        }
        return Math.min(rank, this.MAX_ENTRIES);
    }

    // 점수 등록
    addScore(name, score, customDate) {
        const trimmedName = (name || '').trim().slice(0, 10) || 'PLAYER';
        const now = new Date();
        const dateStr = customDate || this.formatDate(now);
        const timestamp = now.getTime();
        const entryId = 'rank-' + timestamp + '-' + Math.floor(Math.random() * 1000);

        const newEntry = {
            id: entryId,
            name: trimmedName,
            score: Number(score),
            date: dateStr,
            timestamp: timestamp
        };

        const scores = this.getScores();
        scores.push(newEntry);

        // 점수 내림차순, 동점일 경우 최신순 정렬
        scores.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return (b.timestamp || 0) - (a.timestamp || 0);
        });

        // 최대 50위까지만 보관
        const trimmedScores = scores.slice(0, this.MAX_ENTRIES);
        this.saveScores(trimmedScores);

        // 갱신된 순위표 렌더링 및 하이라이트
        this.renderTable(entryId);

        const rankIndex = trimmedScores.findIndex(item => item.id === entryId);
        return {
            rank: rankIndex !== -1 ? rankIndex + 1 : null,
            id: entryId
        };
    }

    // 모든 기록 초기화
    clearAllScores() {
        const modeLabel = this.mode === 'classic' ? '1976 클래식 모드 ' : '네온 모드 ';
        if (confirm(`${modeLabel}순위표의 모든 기록을 초기화하시겠습니까?`)) {
            localStorage.removeItem(this.getStorageKey());
            this.saveScores([]);
            this.renderTable();
        }
    }

    // 테이블 렌더링
    renderTable(highlightId = null) {
        if (!this.tableBody) return;
        const scores = this.getScores();

        if (this.totalCountBadge) {
            this.totalCountBadge.textContent = `${scores.length} / ${this.MAX_ENTRIES}`;
        }

        if (scores.length === 0) {
            this.tableBody.innerHTML = '';
            if (this.emptyState) this.emptyState.style.display = 'block';
            return;
        }

        if (this.emptyState) this.emptyState.style.display = 'none';

        let html = '';
        scores.forEach((entry, idx) => {
            const rank = idx + 1;
            let rankClass = 'rank-normal';
            let medal = `${rank}`;

            if (rank === 1) {
                rankClass = 'rank-1';
                medal = this.mode === 'classic' ? '1ST' : '🥇 1';
            } else if (rank === 2) {
                rankClass = 'rank-2';
                medal = this.mode === 'classic' ? '2ND' : '🥈 2';
            } else if (rank === 3) {
                rankClass = 'rank-3';
                medal = this.mode === 'classic' ? '3RD' : '🥉 3';
            } else if (rank <= 10) {
                rankClass = 'rank-top10';
            }

            const isHighlight = highlightId && entry.id === highlightId ? ' highlighted-row' : '';

            // XSS 방지 escape
            const safeName = this.escapeHtml(entry.name);
            const formattedScore = Number(entry.score).toLocaleString();

            html += `
                <tr class="leaderboard-row ${rankClass}${isHighlight}" id="row-${entry.id}">
                    <td class="col-rank">
                        <span class="rank-badge ${rankClass}">${medal}</span>
                    </td>
                    <td class="col-name" title="${safeName}">${safeName}</td>
                    <td class="col-score">${formattedScore}</td>
                    <td class="col-date" title="${entry.date}">${entry.date}</td>
                </tr>
            `;
        });

        this.tableBody.innerHTML = html;

        // 하이라이트된 행으로 스크롤 이동
        if (highlightId) {
            setTimeout(() => {
                const targetRow = document.getElementById(`row-${highlightId}`);
                if (targetRow) {
                    targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 150);
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // 사이드바 열기 / 닫기
    openSidebar(highlightId = null) {
        if (!this.sidebar) return;
        this.sidebar.classList.add('open');
        this.toggleBtn.classList.add('active');
        this.renderTable(highlightId);
    }

    closeSidebar() {
        if (!this.sidebar) return;
        this.sidebar.classList.remove('open');
        this.toggleBtn.classList.remove('active');
    }

    toggleSidebar() {
        if (!this.sidebar) return;
        if (this.sidebar.classList.contains('open')) {
            this.closeSidebar();
        } else {
            this.openSidebar();
        }
    }

    // 랭킹 등록 모달 표시
    showRegisterModal(score, onDone) {
        if (!this.rankModal) {
            if (onDone) onDone();
            return;
        }

        const now = new Date();
        const dateStr = this.formatDate(now);
        const expectedRank = this.getEstimatedRank(score);

        this.rankScoreDisplay.textContent = `${Number(score).toLocaleString()} PTS`;
        this.rankDateDisplay.textContent = dateStr;
        const badgePrefix = this.mode === 'classic' ? '■' : '🏆';
        this.rankBadgeDisplay.textContent = `${badgePrefix} 예상 순위: ${expectedRank}위 / 50위`;
        this.rankNameInput.value = '';
        this.rankModal.classList.remove('hidden');

        // 입력창 자동 포커스
        setTimeout(() => {
            this.rankNameInput.focus();
        }, 100);

        // 등록 처리 핸들러
        const submitHandler = () => {
            const name = this.rankNameInput.value.trim() || 'PLAYER';
            const result = this.addScore(name, score, dateStr);
            this.closeRegisterModal();

            // 순위표 사이드바 자동 오픈 & 등록된 행 하이라이트
            this.openSidebar(result.id);

            if (onDone) onDone(result);
        };

        const skipHandler = () => {
            this.closeRegisterModal();
            if (onDone) onDone(null);
        };

        const keyHandler = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitHandler();
            }
        };

        // 일회성 리스너 연결
        this.rankSubmitBtn.onclick = submitHandler;
        this.rankSkipBtn.onclick = skipHandler;
        this.rankNameInput.onkeydown = keyHandler;
    }

    closeRegisterModal() {
        if (this.rankModal) {
            this.rankModal.classList.add('hidden');
            this.rankSubmitBtn.onclick = null;
            this.rankSkipBtn.onclick = null;
            this.rankNameInput.onkeydown = null;
        }
    }

    // 이벤트 리스너 등록
    initEvents() {
        if (this.toggleBtn) {
            this.toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleSidebar();
            });
        }

        if (this.closeBtn) {
            this.closeBtn.addEventListener('click', () => {
                this.closeSidebar();
            });
        }

        if (this.bottomCloseBtn) {
            this.bottomCloseBtn.addEventListener('click', () => {
                this.closeSidebar();
            });
        }

        if (this.clearBtn) {
            this.clearBtn.addEventListener('click', () => {
                this.clearAllScores();
            });
        }

        // 사이드바 내부 클릭 시 닫힘 방지
        if (this.sidebar) {
            this.sidebar.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    }
}

// 전역 인스턴스 생성
window.leaderboardManager = new LeaderboardManager();
