// Indian Poker Web App Code - Vanilla JS

// Sound Synthesizer using Web Audio API
class CasinoSoundEffects {
    constructor() {
        this.ctx = null;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // Play chip bet click sound
    playChip() {
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.08);

        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);

        osc.start(this.ctx.currentTime);
        osc.stop(this.ctx.currentTime + 0.08);
    }

    // Play card draw slide sound
    playCard() {
        this.init();
        if (!this.ctx) return;

        const bufferSize = this.ctx.sampleRate * 0.15; // 0.15s duration
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Generate pink-ish noise for card friction sound
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.05;
        }

        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.15);
        filter.Q.setValueAtTime(1.5, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

        noiseNode.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noiseNode.start(this.ctx.currentTime);
        noiseNode.stop(this.ctx.currentTime + 0.15);
    }

    // Play victory sound (cheerful arpeggio)
    playWin() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.1);

            gain.gain.setValueAtTime(0.12, now + idx * 0.1);
            gain.gain.linearRampToValueAtTime(0.01, now + idx * 0.1 + 0.25);

            osc.start(now + idx * 0.1);
            osc.stop(now + idx * 0.1 + 0.3);
        });
    }

    // Play defeat sound (sad descending chord)
    playLose() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [392.00, 349.23, 311.13, 261.63]; // G4, F4, Eb4, C4
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now + idx * 0.12);

            gain.gain.setValueAtTime(0.08, now + idx * 0.12);
            gain.gain.linearRampToValueAtTime(0.01, now + idx * 0.12 + 0.4);

            osc.start(now + idx * 0.12);
            osc.stop(now + idx * 0.12 + 0.45);
        });
    }

    // Play tie/neutral sound
    playTie() {
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [440.00, 440.00]; // A4, A4
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.15);

            gain.gain.setValueAtTime(0.1, now + idx * 0.15);
            gain.gain.linearRampToValueAtTime(0.01, now + idx * 0.15 + 0.2);

            osc.start(now + idx * 0.15);
            osc.stop(now + idx * 0.15 + 0.25);
        });
    }
}

const sounds = new CasinoSoundEffects();

// Game Logic Controller
class IndianPokerGame {
    constructor() {
        this.deck = [];
        this.discarded = [];
        
        // Chip counts
        this.playerChips = 40;
        this.aiChips = 40;

        // Current round bet stakes
        this.playerBet = 0;
        this.aiBet = 0;
        this.currentPot = 0;
        this.carryoverChips = 0;

        // Cards dealt in current round
        this.playerCard = null;
        this.aiCard = null;

        // Turn management
        this.gameState = 'idle'; // 'idle', 'deal', 'betting', 'showdown', 'gameover'
        this.currentTurn = null; // 'player', 'ai'
        this.starter = null; // 'player', 'ai'
        
        // Stats
        this.roundsPlayed = 0;
        this.playerBluffAttempts = 0;
        this.aiBluffAttempts = 0;
        this.carryoverCount = 0;

        // AI Adaptation Parameters
        this.playerBluffCount = 0;
        this.playerBluffOpportunityCount = 0;
        this.playerValueBetCount = 0;
        this.playerValueBetOpportunityCount = 0;
        this.aiBluffProbability = 0.15; // AI base bluff rate
        this.aiIsBluffingThisRound = false;
        
        // DOM bindings
        this.initDOM();
    }

    initDOM() {
        // Modals
        this.rulesModal = document.getElementById('rules-modal');
        this.gameoverModal = document.getElementById('gameover-modal');

        // Buttons
        this.btnRules = document.getElementById('btn-rules');
        this.btnCloseRules = document.getElementById('btn-close-rules');
        this.btnStartGame = document.getElementById('btn-start-game');
        this.btnRestartGame = document.getElementById('btn-restart-game');

        this.btnFold = document.getElementById('btn-fold');
        this.btnCall = document.getElementById('btn-call');
        this.btnRaise = document.getElementById('btn-raise');

        // Display labels
        this.aiChipsEl = document.getElementById('ai-chips');
        this.playerChipsEl = document.getElementById('player-chips');
        this.totalPotEl = document.getElementById('total-pot');
        this.carryoverBoxEl = document.getElementById('carryover-box');
        this.carryoverAmountEl = document.getElementById('carryover-amount');
        this.deckCountEl = document.getElementById('deck-count');
        this.aiBetAmountEl = document.getElementById('ai-bet-amount');
        this.playerBetAmountEl = document.getElementById('player-bet-amount');
        this.aiBetBubble = document.getElementById('ai-bet-bubble');
        this.playerBetBubble = document.getElementById('player-bet-bubble');
        
        this.announcementEl = document.getElementById('game-announcement');
        this.logContainer = document.getElementById('log-container');

        // Cards DOM elements
        this.playerCardEl = document.getElementById('player-card');
        this.aiCardEl = document.getElementById('ai-card');

        // Raise Control elements
        this.raiseSliderContainer = document.getElementById('raise-slider-container');
        this.raiseRangeInput = document.getElementById('raise-range');
        this.raiseValDisplay = document.getElementById('raise-value-display');
        
        // Status Lights
        this.aiStatusIndicator = document.getElementById('ai-status-indicator');
        this.playerStatusIndicator = document.getElementById('player-status-indicator');
        this.aiZone = document.getElementById('ai-zone');
        this.playerZone = document.getElementById('player-zone');

        // Register action listeners
        this.btnRules.addEventListener('click', () => this.showRules(true));
        this.btnCloseRules.addEventListener('click', () => this.showRules(false));
        this.btnStartGame.addEventListener('click', () => {
            sounds.init();
            this.showRules(false);
            this.startGame();
        });
        this.btnRestartGame.addEventListener('click', () => {
            this.gameoverModal.classList.remove('open');
            this.resetGame();
        });

        // Betting actions
        this.btnFold.addEventListener('click', () => this.handlePlayerAction('fold'));
        this.btnCall.addEventListener('click', () => this.handlePlayerAction('call'));
        this.btnRaise.addEventListener('click', () => {
            const amt = parseInt(this.raiseRangeInput.value, 10);
            this.handlePlayerAction('raise', amt);
        });

        // Raise slider bindings
        this.raiseRangeInput.addEventListener('input', (e) => {
            this.raiseValDisplay.textContent = e.target.value;
        });

        // Quick bet buttons
        document.querySelectorAll('.quick-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const val = e.target.dataset.val;
                if (val) {
                    const parsedVal = parseInt(val, 10);
                    const currentMax = parseInt(this.raiseRangeInput.max, 10);
                    this.raiseRangeInput.value = Math.min(parsedVal, currentMax);
                    this.raiseValDisplay.textContent = this.raiseRangeInput.value;
                    sounds.playChip();
                } else if (e.target.id === 'btn-quick-max') {
                    this.raiseRangeInput.value = this.raiseRangeInput.max;
                    this.raiseValDisplay.textContent = this.raiseRangeInput.max;
                    sounds.playChip();
                }
            });
        });

        // Set initial modal open state
        this.showRules(true);
    }

    showRules(visible) {
        if (visible) {
            this.rulesModal.classList.add('open');
        } else {
            this.rulesModal.classList.remove('open');
        }
    }

    startGame() {
        this.logSystem('게임을 시작합니다. 웰컴 투 클래식 인디언 포커!');
        this.resetGame();
    }

    resetGame() {
        this.playerChips = 40;
        this.aiChips = 40;
        this.carryoverChips = 0;
        this.roundsPlayed = 0;
        this.playerBluffAttempts = 0;
        this.aiBluffAttempts = 0;
        this.carryoverCount = 0;
        
        // AI model resets
        this.playerBluffCount = 0;
        this.playerBluffOpportunityCount = 0;
        this.playerValueBetCount = 0;
        this.playerValueBetOpportunityCount = 0;
        this.aiBluffProbability = 0.15;

        // Initialize deck
        this.initializeDeck();
        this.discarded = [];

        // Random starter
        this.starter = Math.random() < 0.5 ? 'player' : 'ai';
        this.logContainer.innerHTML = '';
        
        this.startRound();
    }

    initializeDeck() {
        const suits = ['spade', 'diamond'];
        this.deck = [];
        for (let num = 1; num <= 10; num++) {
            for (const suit of suits) {
                this.deck.push({ number: num, suit: suit });
            }
        }
        this.shuffleDeck();
        this.logSystem('카드를 모두 섞었습니다 (총 20장).');
    }

    shuffleDeck() {
        // Fisher-Yates shuffle
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    updateUI() {
        this.aiChipsEl.textContent = this.aiChips;
        this.playerChipsEl.textContent = this.playerChips;
        this.totalPotEl.textContent = this.currentPot;
        this.deckCountEl.textContent = this.deck.length;
        
        // Carryover display
        if (this.carryoverChips > 0) {
            this.carryoverBoxEl.style.display = 'block';
            this.carryoverAmountEl.textContent = this.carryoverChips;
        } else {
            this.carryoverBoxEl.style.display = 'none';
        }

        // Active Turn Highlight and Announcement class sync
        const announceEl = this.announcementEl;
        announceEl.className = 'game-announcement'; // Reset class

        if (this.gameState === 'betting') {
            if (this.currentTurn === 'player') {
                this.playerZone.classList.add('active-turn');
                this.aiZone.classList.remove('active-turn');
                this.playerStatusIndicator.textContent = '내 차례 (베팅 중)';
                this.aiStatusIndicator.textContent = '대기 중';
                announceEl.classList.add('announcement-player');
            } else {
                this.aiZone.classList.add('active-turn');
                this.playerZone.classList.remove('active-turn');
                this.playerStatusIndicator.textContent = '상대 턴 (대기)';
                this.aiStatusIndicator.textContent = '생각 중 (베팅 중)';
                announceEl.classList.add('announcement-ai');
            }
        } else {
            this.playerZone.classList.remove('active-turn');
            this.aiZone.classList.remove('active-turn');
            this.playerStatusIndicator.textContent = '대기 중';
            this.aiStatusIndicator.textContent = '대기 중';
        }

        // Bet amounts bubble display
        if (this.gameState !== 'idle') {
            this.aiBetAmountEl.textContent = this.aiBet;
            this.playerBetAmountEl.textContent = this.playerBet;
            this.aiBetBubble.style.display = 'flex';
            this.playerBetBubble.style.display = 'flex';
        } else {
            this.aiBetBubble.style.display = 'none';
            this.playerBetBubble.style.display = 'none';
        }
    }

    logSystem(msg) {
        this.writeLog(msg, 'sys');
    }

    logPlayer(msg) {
        this.writeLog(msg, 'player');
    }

    logAI(msg) {
        this.writeLog(msg, 'ai');
    }

    logAlert(msg) {
        this.writeLog(msg, 'alert');
    }

    logWin(msg) {
        this.writeLog(msg, 'win');
    }

    writeLog(msg, type) {
        const div = document.createElement('div');
        div.className = `log-msg log-msg-${type}`;
        div.innerHTML = `[${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'})}] ${msg}`;
        this.logContainer.appendChild(div);
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
    }

    announce(msg) {
        this.announcementEl.textContent = msg;
    }

    // Trump card positions mapper for realistic layouts
    getCardGridPositions(num) {
        switch(num) {
            case 1: return [{r: 3, c: 2}];
            case 2: return [{r: 1, c: 2}, {r: 5, c: 2}];
            case 3: return [{r: 1, c: 2}, {r: 3, c: 2}, {r: 5, c: 2}];
            case 4: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 5: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 3, c: 2}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 6: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 3, c: 1}, {r: 3, c: 3}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 7: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 2, c: 2}, {r: 3, c: 1}, {r: 3, c: 3}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 8: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 2, c: 2}, {r: 3, c: 1}, {r: 3, c: 3}, {r: 4, c: 2}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 9: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 2, c: 1}, {r: 2, c: 3}, {r: 3, c: 2}, {r: 4, c: 1}, {r: 4, c: 3}, {r: 5, c: 1}, {r: 5, c: 3}];
            case 10: return [{r: 1, c: 1}, {r: 1, c: 3}, {r: 2, c: 1}, {r: 2, c: 3}, {r: 2, c: 2}, {r: 4, c: 2}, {r: 4, c: 1}, {r: 4, c: 3}, {r: 5, c: 1}, {r: 5, c: 3}];
            default: return [];
        }
    }

    // Set up card element visual
    renderCardElement(el, card, hidden) {
        const front = el.querySelector('.card-front');
        
        // Remove old classes
        front.className = 'card-front';
        
        if (card) {
            const suitSymbol = card.suit === 'spade' ? '♠' : '♦';
            const suitClass = card.suit === 'spade' ? 'card-suit-spade' : 'card-suit-diamond';
            front.classList.add(suitClass);
            
            // Value display (1 is represented as A)
            const valueStr = card.number === 1 ? 'A' : card.number;
            
            // Build actual trump suit layout grid
            const positions = this.getCardGridPositions(card.number);
            let centerHTML = `<div class="card-center-grid grid-${card.number}">`;
            positions.forEach(pos => {
                centerHTML += `<div class="suit-item" style="grid-row: ${pos.r}; grid-column: ${pos.c};">${suitSymbol}</div>`;
            });
            centerHTML += `</div>`;

            // Front inner layout - absolutely placed elements
            front.innerHTML = `
                <div class="card-corner top-left">
                    <span class="card-value">${valueStr}</span>
                    <span class="card-suit">${suitSymbol}</span>
                </div>
                ${centerHTML}
                <div class="card-corner bottom-right">
                    <span class="card-value">${valueStr}</span>
                    <span class="card-suit">${suitSymbol}</span>
                </div>
            `;
        }

        if (hidden) {
            el.classList.add('card-hidden');
            el.classList.remove('card-revealed');
        } else {
            el.classList.remove('card-hidden');
            el.classList.add('card-revealed');
        }
    }

    startRound() {
        this.gameState = 'deal';
        
        // Check game over condition
        if (this.playerChips <= 0 || this.aiChips <= 0) {
            this.endGame();
            return;
        }

        // Reshuffle deck if all 20 cards have been depleted
        if (this.deck.length < 2) {
            this.logAlert('📢 [덱 소진] 모든 카드가 소진되어 버려진 20장의 카드를 수거하고 다시 셔플합니다.');
            this.initializeDeck();
            this.discarded = [];
        }

        this.roundsPlayed++;
        this.aiIsBluffingThisRound = false;

        // Basic Bet collection
        this.playerChips -= 1;
        this.aiChips -= 1;
        this.playerBet = 1;
        this.aiBet = 1;
        this.currentPot = 2 + this.carryoverChips;
        this.carryoverChips = 0;

        sounds.playChip();
        this.updateUI();

        this.logSystem(`--- [라운드 ${this.roundsPlayed}] ---`);
        this.logSystem(`기본 베팅으로 각각 칩 1개를 베팅하였습니다.`);

        // Deal cards
        sounds.playCard();
        this.playerCard = this.deck.pop();
        this.aiCard = this.deck.pop();

        // Render card elements
        // Player cannot see own card -> player card is hidden on player silhouette forehead
        this.renderCardElement(this.playerCardEl, this.playerCard, true);
        // Player can see AI's card -> AI card is revealed on AI silhouette forehead
        this.renderCardElement(this.aiCardEl, this.aiCard, false);

        this.announce(`라운드 ${this.roundsPlayed} 시작! 이마에 카드를 붙이고 있습니다.`);
        
        // Log visible cards
        this.logSystem(`상대방(AI) 이마에 붙은 카드는 [${this.aiCard.suit === 'spade' ? '스페이드' : '다이아몬드'} ${this.aiCard.number}] 입니다.`);

        // Switch to betting mode
        setTimeout(() => {
            this.gameState = 'betting';
            this.currentTurn = this.starter;
            this.logSystem(`${this.starter === 'player' ? '플레이어(나)' : 'AI 플레이어'}의 선공입니다.`);
            this.runTurn();
        }, 1200);
    }

    runTurn() {
        this.updateUI();
        if (this.gameState !== 'betting') return;

        if (this.currentTurn === 'player') {
            this.announce("👉 당신의 차례입니다! 베팅을 선택하세요.");
            this.enablePlayerControls();
        } else {
            this.announce("🤖 AI 플레이어가 차례를 생각하고 있습니다...");
            this.disablePlayerControls();
            this.aiDecideAction();
        }
    }

    disablePlayerControls() {
        this.btnFold.disabled = true;
        this.btnCall.disabled = true;
        this.btnRaise.disabled = true;
        this.raiseRangeInput.disabled = true;
        document.querySelectorAll('.quick-btn').forEach(btn => btn.disabled = true);
    }

    enablePlayerControls() {
        this.btnFold.disabled = false;
        
        // Call button config
        this.btnCall.disabled = false;
        const callAmount = this.aiBet - this.playerBet;
        if (callAmount === 0) {
            document.getElementById('call-text').textContent = '체크 (Check)';
        } else {
            document.getElementById('call-text').textContent = `콜 (Call ${callAmount}칩)`;
        }

        // Raise config - REMOVED raiseCount LIMIT
        const toCall = this.aiBet - this.playerBet;
        const playerMaxAfford = this.playerChips - toCall;
        const maxRaiseVal = Math.min(playerMaxAfford, this.aiChips);

        if (maxRaiseVal < 1) {
            this.btnRaise.disabled = true;
            this.raiseRangeInput.disabled = true;
            document.querySelectorAll('.quick-btn').forEach(btn => btn.disabled = true);
        } else {
            this.btnRaise.disabled = false;
            this.raiseRangeInput.disabled = false;
            document.querySelectorAll('.quick-btn').forEach(btn => btn.disabled = false);
            
            this.raiseRangeInput.min = 1;
            this.raiseRangeInput.max = maxRaiseVal;
            
            // Keep value within bounds
            this.raiseRangeInput.value = Math.min(this.raiseRangeInput.value, maxRaiseVal);
            this.raiseValDisplay.textContent = this.raiseRangeInput.value;
        }
    }

    handlePlayerAction(action, raiseAmt = 0) {
        if (this.gameState !== 'betting' || this.currentTurn !== 'player') return;

        this.disablePlayerControls();

        if (action === 'fold') {
            this.logPlayer(`폴드(기권)하였습니다.`);
            this.announce(`플레이어 폴드. 이번 라운드 패배.`);
            
            // AI wins current pot
            this.aiChips += this.currentPot;
            this.currentPot = 0;
            
            this.showdown(true); // AI wins by fold
        } 
        else if (action === 'call') {
            const callAmount = this.aiBet - this.playerBet;
            if (callAmount === 0) {
                this.logPlayer(`체크하였습니다.`);
                
                if (this.starter === 'ai') {
                    this.showdown(false);
                } else {
                    this.currentTurn = 'ai';
                    this.runTurn();
                }
            } else {
                this.logPlayer(`콜하였습니다. (칩 ${callAmount}개 베팅)`);
                this.playerChips -= callAmount;
                this.playerBet = this.aiBet;
                this.currentPot += callAmount;
                sounds.playChip();
                
                this.showdown(false);
            }
        } 
        else if (action === 'raise') {
            const toCall = this.aiBet - this.playerBet;
            const totalBetIncrement = toCall + raiseAmt;
            
            this.playerChips -= totalBetIncrement;
            this.playerBet = this.aiBet + raiseAmt;
            this.currentPot += totalBetIncrement;
            
            sounds.playChip();
            this.logPlayer(`레이즈! 추가 칩 ${raiseAmt}개 베팅 (총 베팅: ${this.playerBet}칩)`);
            
            if (this.playerCard.number <= 5) {
                this.playerBluffAttempts++;
            }

            this.currentTurn = 'ai';
            this.runTurn();
        }
    }

    // Strategic AI Logic
    aiDecideAction() {
        setTimeout(() => {
            if (this.gameState !== 'betting' || this.currentTurn !== 'ai') return;

            // 1. Calculate Remaining Cards List
            const remainingDeck = [];
            const allCards = [];
            for (let num = 1; num <= 10; num++) {
                allCards.push({ number: num, suit: 'spade' });
                allCards.push({ number: num, suit: 'diamond' });
            }

            // Exclude Player's card and discarded cards
            allCards.forEach(c => {
                const isPlayerCard = (c.number === this.playerCard.number && c.suit === this.playerCard.suit);
                const isDiscarded = this.discarded.some(dc => dc.number === c.number && dc.suit === c.suit);
                if (!isPlayerCard && !isDiscarded) {
                    remainingDeck.push(c);
                }
            });

            const N = remainingDeck.length || 1;
            
            // 2. Real win probability calculation (card counting)
            let winCount = 0;
            let loseCount = 0;
            let tieCount = 0;

            remainingDeck.forEach(c => {
                if (c.number > this.playerCard.number) {
                    winCount++;
                } else if (c.number < this.playerCard.number) {
                    loseCount++;
                } else {
                    tieCount++;
                }
            });

            const pWin = winCount / N;
            const pLose = loseCount / N;
            const pTie = tieCount / N;

            // 3. Bayesian update for Player's bluffing rate
            const thetaBluff = Math.min(0.85, Math.max(0.05, (this.playerBluffCount + 0.2) / (this.playerBluffOpportunityCount + 1)));

            let pWinUpdated = pWin;
            let pLoseUpdated = pLose;
            let pTieUpdated = pTie;

            const playerRaised = (this.playerBet > this.aiBet);

            if (playerRaised) {
                let sumProb = 0;
                const likelihoods = remainingDeck.map(c => {
                    let p = 0.4;
                    if (c.number > this.playerCard.number) {
                        p = thetaBluff;
                    } else if (c.number < this.playerCard.number) {
                        p = 0.80;
                    }
                    sumProb += p;
                    return p;
                });

                if (sumProb > 0) {
                    let winSum = 0;
                    let loseSum = 0;
                    let tieSum = 0;

                    remainingDeck.forEach((c, idx) => {
                        const posterior = likelihoods[idx] / sumProb;
                        if (c.number > this.playerCard.number) {
                            winSum += posterior;
                        } else if (c.number < this.playerCard.number) {
                            loseSum += posterior;
                        } else {
                            tieSum += posterior;
                        }
                    });

                    pWinUpdated = winSum;
                    pLoseUpdated = loseSum;
                    pTieUpdated = tieSum;
                }
            }

            // 4. Expected Value (EV) evaluation
            const toCall = this.playerBet - this.aiBet;
            const finalPot = this.currentPot + toCall;

            const evCall = -toCall + pWinUpdated * finalPot + pTieUpdated * (this.aiBet + toCall);

            // AI Decides Actions:
            let action = 'fold';
            let raiseAmt = 0;

            if (toCall === 0) {
                if (pWinUpdated > 0.60 && this.aiChips > 0) {
                    action = 'raise';
                    const maxPossible = Math.min(this.aiChips, this.playerChips);
                    if (this.playerCard.number <= 4) {
                        raiseAmt = Math.min(1 + Math.floor(Math.random() * 2), maxPossible);
                    } else {
                        raiseAmt = Math.min(2 + Math.floor(Math.random() * 3), maxPossible);
                    }
                } else {
                    action = 'call';
                }
            } else {
                if (evCall > 0) {
                    if (pWinUpdated > 0.70 && this.aiChips > 0 && Math.random() < 0.5) {
                        action = 'raise';
                        const maxPossible = Math.min(this.aiChips, this.playerChips);
                        raiseAmt = Math.min(1 + Math.floor(Math.random() * 3), maxPossible);
                    } else {
                        action = 'call';
                    }
                } else {
                    const canBluff = (this.playerCard.number >= 6 && this.aiChips > 0);
                    if (canBluff && Math.random() < this.aiBluffProbability) {
                        action = 'raise';
                        const maxPossible = Math.min(this.aiChips, this.playerChips);
                        raiseAmt = Math.min(2 + Math.floor(Math.random() * 2), maxPossible);
                        this.aiIsBluffingThisRound = true;
                        this.aiBluffAttempts++;
                        this.logSystem(`[AI 디버그] AI가 블러핑 레이즈를 시도합니다 (현재 AI 블러핑 확률: ${(this.aiBluffProbability*100).toFixed(1)}%).`);
                    } else {
                        action = 'fold';
                    }
                }
            }

            // Ensure raiseAmt is valid
            if (action === 'raise' && raiseAmt <= 0) {
                action = 'call';
            }

            // 5. Execute Action
            if (action === 'fold') {
                this.logAI(`폴드(기권)하였습니다.`);
                this.announce(`AI 폴드. 이번 라운드 승리!`);
                
                this.playerChips += this.currentPot;
                this.currentPot = 0;
                
                this.showdown(true);
            } 
            else if (action === 'call') {
                if (toCall === 0) {
                    this.logAI(`체크하였습니다.`);
                    
                    if (this.starter === 'player') {
                        this.showdown(false);
                    } else {
                        this.currentTurn = 'player';
                        this.runTurn();
                    }
                } else {
                    this.logAI(`콜하였습니다. (칩 ${toCall}개 베팅)`);
                    this.aiChips -= toCall;
                    this.aiBet = this.playerBet;
                    this.currentPot += toCall;
                    sounds.playChip();
                    
                    this.showdown(false);
                }
            } 
            else if (action === 'raise') {
                const totalBetIncrement = toCall + raiseAmt;
                this.aiChips -= totalBetIncrement;
                this.aiBet = this.playerBet + raiseAmt;
                this.currentPot += totalBetIncrement;
                
                sounds.playChip();
                this.logAI(`레이즈! 추가 칩 ${raiseAmt}개 베팅 (총 베팅: ${this.aiBet}칩)`);
                
                this.currentTurn = 'player';
                this.runTurn();
            }
        }, 1200);
    }

    showdown(endedByFold) {
        this.gameState = 'showdown';
        this.disablePlayerControls();
        this.updateUI();

        // Reveal Player card (flip animation)
        this.renderCardElement(this.playerCardEl, this.playerCard, false);

        setTimeout(() => {
            if (endedByFold) {
                this.logSystem(`[결과] 카드 공개: 플레이어[${this.playerCard.number}] vs AI 플레이어[${this.aiCard.number}]`);
                this.finalizeLearningTracker();
                this.nextRoundDelay();
            } else {
                this.logSystem(`[쇼다운] 카드 공개! 플레이어[${this.playerCard.number}] vs AI 플레이어[${this.aiCard.number}]`);
                
                const pNum = this.playerCard.number;
                const aNum = this.aiCard.number;

                if (pNum > aNum) {
                    this.logWin(`플레이어 승리! 판돈 칩 ${this.currentPot}개를 획득합니다.`);
                    this.announce(`플레이어 승리! (+${this.currentPot} 칩)`);
                    this.playerChips += this.currentPot;
                    this.currentPot = 0;
                    sounds.playWin();
                    this.starter = 'player';
                } 
                else if (pNum < aNum) {
                    this.logAI(`AI 플레이어 승리! 판돈 칩 ${this.currentPot}개를 획득합니다.`);
                    this.announce(`AI 플레이어 승리! (+${this.currentPot} 칩)`);
                    this.aiChips += this.currentPot;
                    this.currentPot = 0;
                    sounds.playLose();
                    this.starter = 'ai';
                } 
                else {
                    this.carryoverChips = this.currentPot;
                    this.currentPot = 0;
                    this.carryoverCount++;
                    
                    this.logAlert(`무승부! 판돈 칩 ${this.carryoverChips}개가 다음 라운드로 이월됩니다.`);
                    this.announce(`무승부! 판돈 ${this.carryoverChips}개 이월.`);
                    sounds.playTie();
                }

                this.finalizeLearningTracker();
                this.nextRoundDelay();
            }
        }, 1000);
    }

    finalizeLearningTracker() {
        this.discarded.push(this.playerCard, this.aiCard);

        const playerRaisedThisRound = (this.playerBet > 1);

        // Player bluff tracking logic (AI adaptation)
        if (playerRaisedThisRound) {
            if (this.playerCard.number < this.aiCard.number) {
                this.playerBluffCount++;
                this.playerBluffOpportunityCount++;
                this.logSystem(`[AI 전략 학습] 플레이어의 블러핑 레이즈를 감지 및 학습했습니다.`);
            } else if (this.playerCard.number > this.aiCard.number) {
                this.playerValueBetCount++;
                this.playerValueBetOpportunityCount++;
            }
        } else {
            if (this.playerCard.number < this.aiCard.number) {
                this.playerBluffOpportunityCount++;
            } else if (this.playerCard.number > this.aiCard.number) {
                this.playerValueBetOpportunityCount++;
            }
        }

        // AI bluff feedback loop
        if (this.aiIsBluffingThisRound) {
            const playerCalled = (this.playerBet === this.aiBet);
            if (playerCalled) {
                this.aiBluffProbability = Math.max(0.04, this.aiBluffProbability - 0.04);
                this.logSystem(`[AI 전략 학습] AI의 블러핑이 차단되었습니다. AI의 베팅 신뢰도가 조정됩니다.`);
            } else {
                this.aiBluffProbability = Math.min(0.35, this.aiBluffProbability + 0.02);
            }
        }
    }

    nextRoundDelay() {
        setTimeout(() => {
            this.startRound();
        }, 3500);
    }

    endGame() {
        this.gameState = 'gameover';
        this.disablePlayerControls();
        this.updateUI();

        const playerWon = (this.playerChips > 0);
        
        // Setup stats in modal
        document.getElementById('stat-rounds').textContent = this.roundsPlayed;
        document.getElementById('stat-player-bluffs').textContent = this.playerBluffAttempts;
        document.getElementById('stat-ai-bluffs').textContent = this.aiBluffAttempts;
        document.getElementById('stat-carryovers').textContent = this.carryoverCount;

        const titleEl = document.getElementById('gameover-title');
        const msgEl = document.getElementById('gameover-message');
        const badgeEl = document.getElementById('result-badge');

        if (playerWon) {
            titleEl.textContent = 'VICTORY';
            titleEl.style.color = '#34d399';
            msgEl.textContent = `축하합니다! 총 ${this.roundsPlayed}라운드 끝에 AI 플레이어를 상대로 완벽한 승리를 거두었습니다.`;
            badgeEl.innerHTML = '<i data-lucide="crown"></i>';
            badgeEl.style.color = '#fbbf24';
            badgeEl.style.borderColor = '#fbbf24';
            sounds.playWin();
        } else {
            titleEl.textContent = 'DEFEAT';
            titleEl.style.color = '#ef4444';
            msgEl.textContent = `아쉽게도 모든 칩을 잃고 패배하였습니다. AI 플레이어의 영리한 베팅에 패했습니다.`;
            badgeEl.innerHTML = '<i data-lucide="skull"></i>';
            badgeEl.style.color = '#ef4444';
            badgeEl.style.borderColor = '#ef4444';
            sounds.playLose();
        }

        lucide.createIcons({
            attrs: {
                class: 'gameover-icon'
            },
            nameAttr: 'data-lucide'
        });

        this.gameoverModal.classList.add('open');
    }
}

// Instantiate the game when page loads
window.addEventListener('DOMContentLoaded', () => {
    window.gameInstance = new IndianPokerGame();
});
