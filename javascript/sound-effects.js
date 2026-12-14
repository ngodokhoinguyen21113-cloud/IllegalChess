const SFX_BASE = "audio/sfx";

const SFX_FILES = {
    capture: `${SFX_BASE}/capture.mp3`,
    brilliant: `${SFX_BASE}/brilliant.mp3`,
    castle: `${SFX_BASE}/castle.mp3`,
    check: `${SFX_BASE}/check.mp3`,
    gameEnd: `${SFX_BASE}/game-end.mp3`,
    gameStart: `${SFX_BASE}/game-start.mp3`,
    illegal: `${SFX_BASE}/illegal.mp3`,
    move: `${SFX_BASE}/move.mp3`,
    premove: `${SFX_BASE}/premove.mp3`,
    promote: `${SFX_BASE}/promote.mp3`
};

const audioCache = new Map();
let isSfxUnlocked = false;
let pendingBrilliantSound = false;

function getAudioInstance(key) {
    const src = SFX_FILES[key];
    if (!src) return null;

    if (!audioCache.has(key)) {
        const audio = new Audio(src);
        audio.preload = "auto";
        audioCache.set(key, audio);
    }

    const baseAudio = audioCache.get(key);
    const clone = baseAudio.cloneNode();
    clone.volume = 0.85;
    return clone;
}

export function playSfx(key) {
    try {
        const sound = getAudioInstance(key);
        if (!sound) return;
        sound.currentTime = 0;
        const promise = sound.play();
        if (promise && typeof promise.catch === "function") {
            promise.catch(() => {});
        }

    } catch (_) {
        // Bỏ qua nếu trình duyệt chặn audio
    }
}

export function playBrilliantSfx() {
    if (isSfxUnlocked) {
        playSfx("brilliant");
        return;
    }
    pendingBrilliantSound = true;
}

export function initSfxUnlock() {
    const unlock = () => {
        if (isSfxUnlocked) return;
        isSfxUnlocked = true;
        const sound = getAudioInstance("brilliant");
        if (!sound) return;
        sound.volume = 0;
        sound.currentTime = 0;
        const promise = sound.play();
        if (promise && typeof promise.then === "function") {
            promise.then(() => {
                sound.pause();
                sound.currentTime = 0;
                if (pendingBrilliantSound) {
                    pendingBrilliantSound = false;
                    playSfx("brilliant");
                }
            }).catch(() => {});
        }
    };

    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
}

export function playMoveSfx(gameInstance, moveObj) {
    if (!gameInstance || !moveObj) {
        playSfx("move");
        return;
    }

    if (gameInstance.in_check()) {
        playSfx("check");
        return;
    }

    if (moveObj.promotion) {
        playSfx("promote");
        return;
    }

    const flags = String(moveObj.flags || "");
    if (flags.includes("k") || flags.includes("q")) {
        playSfx("castle");
        return;
    }

    if (moveObj.captured || flags.includes("c") || flags.includes("e")) {
        playSfx("capture");
        return;
    }

    playSfx("move");
}

function findKingSquareOnBoard(gameInstance, kingColor) {
    const boardMatrix = gameInstance.board();
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = boardMatrix[r][c];
            if (cell && cell.type === "k" && cell.color === kingColor) {
                const rank = 8 - r;
                return `${files[c]}${rank}`;
            }
        }
    }
    return null;
}

let kingAlertTimer = null;

export function triggerCheckedKingRedFlash(gameInstance, kingColor = "w", durationMs = 500) {
    const kingSquare = findKingSquareOnBoard(gameInstance, kingColor);
    if (!kingSquare) return;

    const squareEl = document.querySelector(`#myBoard .square-${kingSquare}`);
    if (!squareEl) return;

    if (kingAlertTimer) {
        clearTimeout(kingAlertTimer);
        kingAlertTimer = null;
    }

    document.querySelectorAll("#myBoard .king-check-flash").forEach((el) => {
        el.classList.remove("king-check-flash");
    });

    squareEl.classList.add("king-check-flash");

    kingAlertTimer = window.setTimeout(() => {
        squareEl.classList.remove("king-check-flash");
        kingAlertTimer = null;
    }, durationMs);
}

export function handleIllegalMoveWhenChecked(gameInstance, kingColor = "w") {
    playSfx("illegal");
    if (gameInstance && gameInstance.in_check()) {
        triggerCheckedKingRedFlash(gameInstance, kingColor, 500);
    }
}

export function playReplayMoveSfx(moveObj) {
    if (!moveObj) {
        playSfx("move");
        return;
    }

    const san = String(moveObj.san || "");
    if (san.includes("+") || san.includes("#")) {
        playSfx("check");
        return;
    }

    if (moveObj.promotion) {
        playSfx("promote");
        return;
    }

    const flags = String(moveObj.flags || "");
    if (flags.includes("k") || flags.includes("q")) {
        playSfx("castle");
        return;
    }

    if (moveObj.captured || flags.includes("c") || flags.includes("e")) {
        playSfx("capture");
        return;
    }

    playSfx("move");
}