const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const entriesInput = document.getElementById('entriesInput');
const entryCount = document.getElementById('entryCount');
const resultCount = document.getElementById('resultCount');
const resultsList = document.getElementById('resultsList');
const clearResultsBtn = document.getElementById('clearResultsBtn');
const paletteGrid = document.getElementById('paletteGrid');
const durationSlider = document.getElementById('durationSlider');
const durationValue = document.getElementById('durationValue');
const soundCheckbox = document.getElementById('soundCheckbox');

const hubSpinBtn = document.getElementById('hubSpinBtn');
const mainSpinBtn = document.getElementById('mainSpinBtn');
const shuffleBtn = document.getElementById('shuffleBtn');
const sortBtn = document.getElementById('sortBtn');
const resetBtn = document.getElementById('resetBtn');

const winnerModal = document.getElementById('winnerModal');
const winnerText = document.getElementById('winnerText');
const removeWinnerBtn = document.getElementById('removeWinnerBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanels = document.querySelectorAll('.tab-panel');

const DEFAULT_ENTRIES = ['Pizza', 'Sushi', 'Burgers', 'Tacos', 'Pasta', 'Ramen', 'Salad', 'Curry'];

const PALETTES = {
    vibrant: {
        name: 'Vibrant',
        colors: ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899', '#F97316']
    },
    ocean: {
        name: 'Ocean',
        colors: ['#0284C7', '#0EA5E9', '#06B6D4', '#14B8A6', '#2563EB', '#3B82F6', '#6366F1', '#0891B2']
    },
    sunset: {
        name: 'Sunset',
        colors: ['#DC2626', '#EA580C', '#D97706', '#E11D48', '#F59E0B', '#F97316', '#BE123C', '#B45309']
    },
    neon: {
        name: 'Neon',
        colors: ['#D946EF', '#8B5CF6', '#06B6D4', '#10B981', '#F43F5E', '#3B82F6', '#A855F7', '#14B8A6']
    }
};

let entries = [];
let resultsHistory = [];
let activePaletteKey = 'vibrant';
let spinDuration = 4000;
let currentAngle = 0;
let isSpinning = false;
let lastWinnerIndex = -1;
let audioCtx = null;

// Setup high-DPI canvas for sharp rendering
function setupCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const size = 360;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Render Color Palette Buttons
function renderPalettes() {
    paletteGrid.innerHTML = '';
    Object.entries(PALETTES).forEach(([key, palette]) => {
        const btn = document.createElement('button');
        btn.className = `palette-btn ${key === activePaletteKey ? 'active' : ''}`;
        btn.innerHTML = `
            <span class="palette-name">${palette.name}</span>
            <div class="swatches">
                ${palette.colors.slice(0, 5).map(c => `<span class="swatch" style="background:${c}"></span>`).join('')}
            </div>
        `;
        btn.addEventListener('click', () => {
            activePaletteKey = key;
            renderPalettes();
            drawWheel();
        });
        paletteGrid.appendChild(btn);
    });
}

// Render Results History
function renderResults() {
    resultCount.textContent = resultsHistory.length;
    if (resultsHistory.length === 0) {
        resultsList.innerHTML = '<div class="empty-state">No spins yet. Spin the wheel to see results here.</div>';
        return;
    }
    resultsList.innerHTML = resultsHistory.map((winner, idx) => `
        <div class="result-item">
            <span>${escapeHTML(winner)}</span>
            <span class="result-num">#${resultsHistory.length - idx}</span>
        </div>
    `).join('');
}

function escapeHTML(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getEntries() {
    return entriesInput.value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);
}

// Generate a mechanical tick sound with the Web Audio API
function playTick() {
    if (!soundCheckbox.checked) return;
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.04);
}

// Draw all slices and labels onto the canvas
function drawWheel() {
    const size = 360;
    const center = size / 2;
    const radius = center - 4;
    const colors = PALETTES[activePaletteKey].colors;

    ctx.clearRect(0, 0, size, size);

    if (entries.length === 0) {
        ctx.beginPath();
        ctx.arc(center, center, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#1E293B';
        ctx.fill();
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Add entries to spin', center, center + 5);
        return;
    }

    const sliceAngle = (Math.PI * 2) / entries.length;

    entries.forEach((label, i) => {
        const startAngle = currentAngle + i * sliceAngle;
        const endAngle = startAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(center, center);
        ctx.arc(center, center, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();

        ctx.strokeStyle = 'rgba(11, 17, 33, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 3;

        const maxChars = 14;
        const displayText = label.length > maxChars ? label.slice(0, maxChars - 1) + '…' : label;
        ctx.fillText(displayText, radius - 16, 5);
        ctx.restore();
    });
}

// Find which slice is currently under the top pointer (270 degrees / 1.5 * PI)
function getPointerIndex(angle) {
    const sliceAngle = (Math.PI * 2) / entries.length;
    const pointerAngle = Math.PI * 1.5;
    const relativeAngle = ((pointerAngle - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(relativeAngle / sliceAngle) % entries.length;
}

// Animate the wheel with smooth ease-out physics
function spinWheel() {
    if (isSpinning || entries.length < 2) return;

    isSpinning = true;
    setControlsDisabled(true);

    const startAngle = currentAngle;
    const durationSec = spinDuration / 1000;
    const extraRotations = (Math.max(2, durationSec * 1.4) + Math.random() * 2) * Math.PI * 2;
    const randomOffset = Math.random() * Math.PI * 2;
    const totalRotation = extraRotations + randomOffset;
    const startTime = performance.now();

    let previousSliceIndex = getPointerIndex(currentAngle);

    function animate(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / spinDuration, 1);

        const eased = 1 - Math.pow(1 - progress, 4);
        currentAngle = startAngle + totalRotation * eased;

        drawWheel();

        const currentSliceIndex = getPointerIndex(currentAngle);
        if (currentSliceIndex !== previousSliceIndex) {
            playTick();
            previousSliceIndex = currentSliceIndex;
        }

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            currentAngle = currentAngle % (Math.PI * 2);
            isSpinning = false;
            setControlsDisabled(false);

            lastWinnerIndex = getPointerIndex(currentAngle);
            const winner = entries[lastWinnerIndex];
            resultsHistory.unshift(winner);
            renderResults();
            showWinnerModal(winner);
        }
    }

    requestAnimationFrame(animate);
}

function showWinnerModal(winner) {
    winnerText.textContent = winner;
    winnerModal.classList.add('active');
}

function closeModal() {
    winnerModal.classList.remove('active');
}

function setControlsDisabled(disabled) {
    hubSpinBtn.disabled = disabled;
    mainSpinBtn.disabled = disabled;
    shuffleBtn.disabled = disabled;
    sortBtn.disabled = disabled;
    resetBtn.disabled = disabled;
    entriesInput.disabled = disabled;
    durationSlider.disabled = disabled;
}

function updateFromInput() {
    entries = getEntries();
    entryCount.textContent = entries.length;
    const canSpin = entries.length >= 2;
    hubSpinBtn.disabled = !canSpin;
    mainSpinBtn.disabled = !canSpin;
    drawWheel();
}

// Tab Switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
    });
});

// Event Listeners
entriesInput.addEventListener('input', updateFromInput);
hubSpinBtn.addEventListener('click', spinWheel);
mainSpinBtn.addEventListener('click', spinWheel);

durationSlider.addEventListener('input', (e) => {
    const sec = parseFloat(e.target.value);
    spinDuration = sec * 1000;
    durationValue.textContent = `${sec.toFixed(1)}s`;
});

clearResultsBtn.addEventListener('click', () => {
    resultsHistory = [];
    renderResults();
});

shuffleBtn.addEventListener('click', () => {
    const list = getEntries();
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
    }
    entriesInput.value = list.join('\n');
    updateFromInput();
});

sortBtn.addEventListener('click', () => {
    const list = getEntries().sort((a, b) => a.localeCompare(b));
    entriesInput.value = list.join('\n');
    updateFromInput();
});

resetBtn.addEventListener('click', () => {
    entriesInput.value = DEFAULT_ENTRIES.join('\n');
    currentAngle = 0;
    updateFromInput();
});

removeWinnerBtn.addEventListener('click', () => {
    if (lastWinnerIndex >= 0 && lastWinnerIndex < entries.length) {
        entries.splice(lastWinnerIndex, 1);
        entriesInput.value = entries.join('\n');
        updateFromInput();
    }
    closeModal();
});

closeModalBtn.addEventListener('click', closeModal);
winnerModal.addEventListener('click', (e) => {
    if (e.target === winnerModal) closeModal();
});

// Initialize
setupCanvas();
renderPalettes();
renderResults();
updateFromInput();