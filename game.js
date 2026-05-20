// Zen Stack: Chromatic Ascent - Game Engine

// Game Constants
const BLOCK_HEIGHT = 16;
const BASE_SIZE = 120;
const COS30 = Math.cos(Math.PI / 6); // 0.866
const SIN30 = Math.sin(Math.PI / 6); // 0.5
const SPEED_INC = 0.08;

// HSL hue color variables
let baseHue = 200; // Starts around Indigo/Blue

// Class representing a block in the stack
class Block {
    constructor(gx, gy, w, d, index, color = null) {
        this.gx = gx; // Grid X center
        this.gy = gy; // Grid Y center
        this.w = w;   // Width (Z-axis direction)
        this.d = d;   // Depth (X-axis direction)
        this.index = index;
        
        // Generate chromatic gradient color based on stack index
        const hue = (baseHue + index * 6) % 360;
        this.color = color || `hsl(${hue}, 85%, 60%)`;
        this.colorDark1 = `hsl(${hue}, 80%, 45%)`;
        this.colorDark2 = `hsl(${hue}, 75%, 35%)`;
    }
    
    draw(ctx, cameraY) {
        // Map Grid Space to Isometric Screen Space
        let scrX = (this.gx - this.gy) * COS30 + canvas.width / 2;
        let scrY = (this.gx + this.gy) * SIN30 + canvas.height * 0.7 - (this.index * BLOCK_HEIGHT) - cameraY;
        
        drawIsometricCube(ctx, scrX, scrY, this.w, this.d, BLOCK_HEIGHT, this.color, this.colorDark1, this.colorDark2);
    }
}

// Falling sliced debris block physics
class Debris {
    constructor(gx, gy, w, d, index, vx, vy, color) {
        this.gx = gx;
        this.gy = gy;
        this.w = w;
        this.d = d;
        this.index = index;
        
        const hue = (baseHue + index * 6) % 360;
        this.color = color || `hsl(${hue}, 85%, 60%)`;
        this.colorDark1 = `hsl(${hue}, 80%, 45%)`;
        this.colorDark2 = `hsl(${hue}, 75%, 35%)`;
        
        // Kinematic variables
        this.vy = -1.5; // slight initial upward bounce
        this.gravity = 0.35;
        this.fallOffset = 0; // vertical drop offset in pixels
        this.hx = (this.gx - this.gy) * COS30 + canvas.width / 2;
        
        // Horizontal velocities
        this.vx = (Math.random() - 0.5) * 3;
        this.vz = (Math.random() - 0.5) * 3;
        this.rot = 0;
        this.rotSpeed = (Math.random() - 0.5) * 0.05;
    }
    
    update() {
        this.vy += this.gravity;
        this.fallOffset += this.vy;
        this.hx += this.vx;
        this.rot += this.rotSpeed;
    }
    
    draw(ctx, cameraY) {
        let scrX = this.hx;
        // Apply vertical falling offset
        let scrY = (this.gx + this.gy) * SIN30 + canvas.height * 0.7 - (this.index * BLOCK_HEIGHT) - cameraY + this.fallOffset;
        
        ctx.save();
        // Translate and draw rotating debris
        ctx.translate(scrX, scrY);
        ctx.rotate(this.rot);
        drawIsometricCube(ctx, 0, 0, this.w, this.d, BLOCK_HEIGHT, this.color, this.colorDark1, this.colorDark2);
        ctx.restore();
    }
}

// Drawing core helper
function drawIsometricCube(ctx, x, y, w, d, h, colTop, colLeft, colRight) {
    if (w <= 0 || d <= 0) return;
    
    // Corner offset vectors in isometric layout
    let dx_w = -w * COS30;
    let dy_w = w * SIN30;
    
    let dx_d = d * COS30;
    let dy_d = d * SIN30;
    
    // Top Face (Diamond)
    ctx.fillStyle = colTop;
    ctx.beginPath();
    ctx.moveTo(x, y - h); // Top
    ctx.lineTo(x + dx_d, y - h + dy_d); // Right
    ctx.lineTo(x + dx_d + dx_w, y - h + dy_d + dy_w); // Bottom
    ctx.lineTo(x + dx_w, y - h + dy_w); // Left
    ctx.closePath();
    ctx.fill();
    
    // Left Face (Polygon)
    ctx.fillStyle = colLeft;
    ctx.beginPath();
    ctx.moveTo(x + dx_w, y - h + dy_w);
    ctx.lineTo(x + dx_d + dx_w, y - h + dy_d + dy_w);
    ctx.lineTo(x + dx_d + dx_w, y + dy_d + dy_w);
    ctx.lineTo(x + dx_w, y + dy_w);
    ctx.closePath();
    ctx.fill();
    
    // Right Face (Polygon)
    ctx.fillStyle = colRight;
    ctx.beginPath();
    ctx.moveTo(x + dx_d, y - h + dy_d);
    ctx.lineTo(x + dx_d + dx_w, y - h + dy_d + dy_w);
    ctx.lineTo(x + dx_d + dx_w, y + dy_d + dy_w);
    ctx.lineTo(x + dx_d, y + dy_d);
    ctx.closePath();
    ctx.fill();
}

// Sparkle Particle
class Sparkle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 5;
        this.vy = (Math.random() - 0.5) * 5 - 2;
        this.color = color;
        this.size = Math.random() * 3 + 2;
        this.life = Math.random() * 20 + 15;
        this.maxLife = this.life;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.1; // gravity
        this.life--;
    }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
}

// Game Core States
let canvas, ctx;
let stack = [];
let debrisList = [];
let particles = [];
let score = 0;
let highScore = 0;
let gameState = 'START'; // START, PLAYING, PAUSED, GAMEOVER

// Camera offsets
let cameraY = 0;
let targetCameraY = 0;

// Active Block details
let activeBlock = {
    gx: 0, gy: 0, w: BASE_SIZE, d: BASE_SIZE,
    slideAxis: 'x', // 'x' or 'y' (which maps to isometric left/right diagonals)
    direction: 1,   // 1 or -1
    position: -200, // starting slide coordinate
    speed: 3
};

// Combo count details
let perfectCombo = 0;
let soundScaleIndex = 0;
let baseBlockW = BASE_SIZE;
let baseBlockD = BASE_SIZE;

// Audio Context variables
let audioCtx = null;
let audioEnabled = false;
// Harmony: C Pentatonic Major Scale notes
const PENTATONIC_SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

// Initialize on DOM load
window.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    
    // Load highscore
    highScore = parseInt(localStorage.getItem('zenstack_highscore')) || 0;
    document.getElementById('high-score').textContent = highScore;
    
    setupInputListeners();
    
    requestAnimationFrame(gameLoop);
});

// Setup click and keyboard controls
function setupInputListeners() {
    // Tap action (Canvas Click or touch anywhere)
    const triggerDrop = (e) => {
        if (e) e.preventDefault();
        
        if (gameState === 'PLAYING') {
            dropBlock();
        }
    };
    
    canvas.addEventListener('touchstart', triggerDrop, { passive: false });
    canvas.addEventListener('mousedown', triggerDrop);
    
    // Space bar drop shortcut
    window.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            triggerDrop();
        }
    });
    
    // UI utilities
    const startBtn = document.getElementById('start-btn');
    startBtn.addEventListener('click', () => {
        initAudioEngine();
        startGame();
    });

    const audioBtn = document.getElementById('audio-toggle');
    audioBtn.addEventListener('click', () => {
        audioEnabled = !audioEnabled;
        if (audioEnabled) {
            initAudioEngine();
            audioBtn.querySelector('.icon').textContent = '🔊';
            playTone(440, 'sine', 0.1, 0.05);
        } else {
            audioBtn.querySelector('.icon').textContent = '🔇';
        }
    });

    const pauseBtn = document.getElementById('pause-btn');
    pauseBtn.addEventListener('click', () => {
        togglePause();
    });
}

function initAudioEngine() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Procedural synthesizer
function playTone(freq, type, duration, volume = 0.05) {
    if (!audioCtx || !audioEnabled) return;
    try {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    } catch(e){}
}

// Musical stack chimes
function playPluckSound(noteIndex, isPerfect = false) {
    if (!audioCtx || !audioEnabled) return;
    try {
        const baseFreq = PENTATONIC_SCALE[noteIndex % PENTATONIC_SCALE.length];
        
        // Trigger a clean electric harp sound
        playTone(baseFreq, 'sine', 0.35, 0.08);
        
        if (isPerfect) {
            // Trigger a higher harmonized chime arpeggio
            setTimeout(() => {
                playTone(baseFreq * 1.5, 'triangle', 0.25, 0.04);
            }, 60);
            setTimeout(() => {
                playTone(baseFreq * 2, 'sine', 0.2, 0.03);
            }, 120);
        }
    } catch(e){}
}

function playGameOverSound() {
    if (!audioCtx || !audioEnabled) return;
    try {
        // Falling rumble
        const duration = 0.7;
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(40, audioCtx.currentTime + duration);
        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
        
        // Dissolve glass crash
        setTimeout(() => playTone(120, 'triangle', 0.2, 0.1), 100);
    } catch(e){}
}

function triggerSparkles(x, y, color) {
    for (let i = 0; i < 15; i++) {
        particles.push(new Sparkle(x, y, color));
    }
}

// Initialize Game loop
function startGame() {
    baseHue = Math.floor(Math.random() * 360); // Select random starting hue spectrum
    score = 0;
    perfectCombo = 0;
    soundScaleIndex = 0;
    baseBlockW = BASE_SIZE;
    baseBlockD = BASE_SIZE;
    
    cameraY = 0;
    targetCameraY = 0;
    
    stack = [];
    debrisList = [];
    particles = [];
    
    document.getElementById('score').textContent = score;
    document.getElementById('pause-btn').removeAttribute('disabled');
    
    // Seed initial block base
    stack.push(new Block(0, 0, BASE_SIZE, BASE_SIZE, 0));
    
    spawnActiveBlock();
    
    gameState = 'PLAYING';
    document.getElementById('screen-overlay').classList.remove('active');
    
    // Play warm intro synth
    playTone(261.63, 'sine', 0.25, 0.06);
    setTimeout(() => playTone(329.63, 'sine', 0.25, 0.06), 80);
}

// Spawns active sliding block on top
function spawnActiveBlock() {
    const top = stack[stack.length - 1];
    const index = stack.length;
    
    activeBlock.w = top.w;
    activeBlock.d = top.d;
    activeBlock.index = index;
    
    // Alternate axes on X and Y diagonals
    activeBlock.slideAxis = index % 2 === 0 ? 'x' : 'y';
    activeBlock.direction = 1;
    
    // Speed increases slightly with height
    activeBlock.speed = 3 + Math.min(index * 0.05, 5);
    
    if (activeBlock.slideAxis === 'x') {
        activeBlock.position = -220; // slide from bottom-left
        activeBlock.gx = -220;
        activeBlock.gy = top.gy;
    } else {
        activeBlock.position = -220; // slide from bottom-right
        activeBlock.gx = top.gx;
        activeBlock.gy = -220;
    }
    
    // Hue color matches index
    const hue = (baseHue + index * 6) % 360;
    activeBlock.color = `hsl(${hue}, 85%, 60%)`;
}

// Logic: Check overlap and slice block
function dropBlock() {
    const top = stack[stack.length - 1];
    
    let isOverlap = false;
    let perfectFit = false;
    
    let slicedSize = 0;
    let newW = activeBlock.w;
    let newD = activeBlock.d;
    let newGx = activeBlock.gx;
    let newGy = activeBlock.gy;
    
    const snapThreshold = 3.5; // Snap range for perfect alignment
    
    if (activeBlock.slideAxis === 'x') {
        // Moving along grid X-axis
        let diff = activeBlock.gx - top.gx;
        
        if (Math.abs(diff) < snapThreshold) {
            // Perfect snap
            newGx = top.gx;
            perfectFit = true;
            isOverlap = true;
        } else {
            // Check overlaps
            let minX = Math.max(activeBlock.gx - activeBlock.w/2, top.gx - top.w/2);
            let maxX = Math.min(activeBlock.gx + activeBlock.w/2, top.gx + top.w/2);
            
            if (minX < maxX) {
                newW = maxX - minX;
                newGx = (minX + maxX) / 2;
                slicedSize = activeBlock.w - newW;
                isOverlap = true;
                
                // Spawn falling sliced block debris
                let debrisW = slicedSize;
                let debrisD = activeBlock.d;
                let debrisGx;
                
                if (activeBlock.gx > top.gx) {
                    debrisGx = maxX + debrisW / 2;
                } else {
                    debrisGx = minX - debrisW / 2;
                }
                
                debrisList.push(new Debris(debrisGx, activeBlock.gy, debrisW, debrisD, activeBlock.index, activeBlock.direction * 1.5, -1, activeBlock.color));
            }
        }
    } else {
        // Moving along grid Y-axis
        let diff = activeBlock.gy - top.gy;
        
        if (Math.abs(diff) < snapThreshold) {
            // Perfect snap
            newGy = top.gy;
            perfectFit = true;
            isOverlap = true;
        } else {
            // Check overlaps
            let minY = Math.max(activeBlock.gy - activeBlock.d/2, top.gy - top.d/2);
            let maxY = Math.min(activeBlock.gy + activeBlock.d/2, top.gy + top.d/2);
            
            if (minY < maxY) {
                newD = maxY - minY;
                newGy = (minY + maxY) / 2;
                slicedSize = activeBlock.d - newD;
                isOverlap = true;
                
                // Spawn falling debris
                let debrisW = activeBlock.w;
                let debrisD = slicedSize;
                let debrisGy;
                
                if (activeBlock.gy > top.gy) {
                    debrisGy = maxY + debrisD / 2;
                } else {
                    debrisGy = minY - debrisGy / 2;
                }
                
                debrisList.push(new Debris(activeBlock.gx, debrisGy, debrisW, debrisD, activeBlock.index, activeBlock.direction * 1.5, -1, activeBlock.color));
            }
        }
    }
    
    if (isOverlap) {
        // 1. Placement Successful
        if (perfectFit) {
            perfectCombo++;
            // Increment sound scale arpeggio
            soundScaleIndex++;
            playPluckSound(soundScaleIndex, true);
            
            // Visual perfect ring sparkle
            let topScrX = (newGx - newGy) * COS30 + canvas.width / 2;
            let topScrY = (newGx + newGy) * SIN30 + canvas.height * 0.7 - (stack.length * BLOCK_HEIGHT) - cameraY;
            triggerSparkles(topScrX, topScrY, '#ffffff');
            
            // Grow active block back a bit on combos!
            if (perfectCombo >= 4) {
                if (activeBlock.slideAxis === 'x' && newW < BASE_SIZE) {
                    newW = Math.min(newW + 8, BASE_SIZE);
                    newGx = top.gx;
                } else if (newD < BASE_SIZE) {
                    newD = Math.min(newD + 8, BASE_SIZE);
                    newGy = top.gy;
                }
            }
        } else {
            // Break combo streak
            perfectCombo = 0;
            // Play regular sound note and reset/decrement index
            soundScaleIndex = Math.max(0, soundScaleIndex - 2);
            playPluckSound(soundScaleIndex, false);
        }
        
        // Place active block onto stack
        const newBlock = new Block(newGx, newGy, newW, newD, activeBlock.index, activeBlock.color);
        stack.push(newBlock);
        
        // Update Score
        score = stack.length - 1;
        document.getElementById('score').textContent = score;
        
        // Scroll Camera Up
        targetCameraY = (stack.length - 1) * BLOCK_HEIGHT;
        
        // Seed next sliding block
        spawnActiveBlock();
    } else {
        // 2. Complete Miss - Game Over
        triggerGameOver();
    }
}

// Game Over sequences
function triggerGameOver() {
    gameState = 'GAMEOVER';
    playGameOverSound();
    
    // Active block falls entirely
    debrisList.push(new Debris(activeBlock.gx, activeBlock.gy, activeBlock.w, activeBlock.d, activeBlock.index, activeBlock.direction * 2, -2, activeBlock.color));
    
    // Save High Score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('zenstack_highscore', highScore);
        document.getElementById('high-score').textContent = highScore;
    }
    
    document.getElementById('pause-btn').setAttribute('disabled', 'true');
    
    // Set overlay text
    document.getElementById('overlay-title').textContent = "KULE YIKILDI";
    document.getElementById('overlay-desc').innerHTML = `Blokları hizalamada hata yaptın!<br><br><span style="font-size:1.3rem; font-weight:bold; color:#6366f1;">SKOR: ${score}</span>`;
    document.getElementById('start-btn').textContent = "KULEYİ YENİDEN BAŞLAT";
    document.getElementById('screen-overlay').classList.add('active');
}

// Pause Management
function togglePause() {
    if (gameState === 'PLAYING') {
        gameState = 'PAUSED';
        document.getElementById('pause-btn').querySelector('.icon').textContent = '▶';
        playTone(300, 'sine', 0.1, 0.05);
    } else if (gameState === 'PAUSED') {
        gameState = 'PLAYING';
        document.getElementById('pause-btn').querySelector('.icon').textContent = '⏸';
        playTone(500, 'sine', 0.1, 0.05);
    }
}

// Core Game Loop
function gameLoop(timestamp) {
    if (gameState === 'PLAYING') {
        updateActiveBlock();
        updateDebris();
    } else if (gameState === 'GAMEOVER') {
        updateDebris();
    }
    
    // Smooth camera Y scrolling (Linear Interpolation)
    cameraY += (targetCameraY - cameraY) * 0.08;
    
    // Update active sparkles
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => p.update());
    
    draw();
    
    requestAnimationFrame(gameLoop);
}

// Tick: move active sliding block
function updateActiveBlock() {
    activeBlock.position += activeBlock.direction * activeBlock.speed;
    
    // Bounce block back and forth on screen limits
    if (activeBlock.position > 150) {
        activeBlock.position = 150;
        activeBlock.direction = -1;
    } else if (activeBlock.position < -150) {
        activeBlock.position = -150;
        activeBlock.direction = 1;
    }
    
    // Map sliding coordinate back to grid coordinates
    const top = stack[stack.length - 1];
    if (activeBlock.slideAxis === 'x') {
        activeBlock.gx = top.gx + activeBlock.position;
    } else {
        activeBlock.gy = top.gy + activeBlock.position;
    }
}

// Tick: falling sliced debris block kinematics
function updateDebris() {
    debrisList.forEach(deb => deb.update());
    // Filter out debris that falls far off screen
    debrisList = debrisList.filter(deb => deb.fallOffset < 400);
}

// Renderer logic
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 1. Draw stack blocks
    // We only need to draw the top ~20 blocks in the stack for optimization!
    const startIdx = Math.max(0, stack.length - 20);
    for (let i = startIdx; i < stack.length; i++) {
        stack[i].draw(ctx, cameraY);
    }
    
    // 2. Draw active sliding block (Only if game is active)
    if (gameState === 'PLAYING') {
        drawActiveBlock();
    }
    
    // 3. Draw falling sliced debris
    debrisList.forEach(deb => {
        deb.draw(ctx, cameraY);
    });
    
    // 4. Draw sparkles
    particles.forEach(p => {
        p.draw(ctx);
    });
}

// Drawing active block
function drawActiveBlock() {
    // Map Grid X/Y coordinates to screen coordinates
    let scrX = (activeBlock.gx - activeBlock.gy) * COS30 + canvas.width / 2;
    let scrY = (activeBlock.gx + activeBlock.gy) * SIN30 + canvas.height * 0.7 - (activeBlock.index * BLOCK_HEIGHT) - cameraY;
    
    // Generate shaded face colors
    const hue = (baseHue + activeBlock.index * 6) % 360;
    const colTop = activeBlock.color;
    const colLeft = `hsl(${hue}, 80%, 45%)`;
    const colRight = `hsl(${hue}, 75%, 35%)`;
    
    drawIsometricCube(ctx, scrX, scrY, activeBlock.w, activeBlock.d, BLOCK_HEIGHT, colTop, colLeft, colRight);
}
