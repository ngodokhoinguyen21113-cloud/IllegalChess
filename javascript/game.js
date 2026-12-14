import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    setDoc,
    arrayUnion,
    increment
} from "./firebase-config.js";
import {
    setEvalBarVisible,
    updateEvalBarUI,
    evaluateVariantState
} from "./variants.js";
import { t, initLangSwitcher, applyStaticTranslations } from "./i18n.js?v=2";
import {
    createEmptyReviewSummary,
    analyzeFullGameWithStockfish,
    applyWhiteCpToEvalBar,
    evaluateFenWithStockfish,
    saveReviewSessionPayload,
    MOVE_EVALUATION_COLORS
} from "./game-review.js?v=4";
import {
    playSfx,
    playBrilliantSfx,
    initSfxUnlock,
    playMoveSfx,
    playReplayMoveSfx,
    handleIllegalMoveWhenChecked
} from "./sound-effects.js?v=3";
import { attachRightClickArrows } from "./board-arrows.js";
import {
    createVariantAwarePieceTheme,
    getLegalMovesForMode,
    tryMoveForMode
} from "./knightmare.js";

let board = null;
const game = new Chess();
let stockfish = null;
let botMoveTimer = null;
let isMatchStarted = false;
let isBotThinking = false;
let isGameFinished = false;
let isResigned = false;
let isVariantOver = false;
let variantWinner = null; // "w" | "b" | null
let whiteChecks = 0;
let blackChecks = 0;
let currentUser = null;
let matchSaved = false;
let isReviewAnalyzing = false;
let reviewSummary = createEmptyReviewSummary();
let pendingPremoves = [];

let viewMoveIndex = null;
let lastRenderedMoveIndex = -1;
let selectedSquare = null;
let arrowController = null;
let justSelectedByClickSquare = null;
let customVerboseMoves = [];
let boardRenderTimer = null;
const KOTH_CENTER_SQUARES = ["d4", "e4", "d5", "e5"];

const SETTINGS_STORAGE_KEY = "illegal_chess_board_settings";
const BOARD_COLOR_PRESETS = {
    "classic-green": { light: "#eeeed2", dark: "#769656" },
    chocolate: { light: "#f0d9b5", dark: "#b58863" },
    slate: { light: "#dee3e6", dark: "#607d8b" },
    purple: { light: "#e6e0f0", dark: "#6c5b8c" },
    pink: { light: "#F5F0F1", dark: "#EC94A4" },
    "icy-sea": { light: "#d8f3f5", dark: "#3f8da2" },
    wood: { light: "#f0e6d2", dark: "#b58863" }
};

let boardSettings = {
    pieceSet: "classic", // "classic" | "neo" | "icy-sea" | "wood"
    preset: "classic-green",
    lightColor: "#eeeed2",
    darkColor: "#769656",
    premoveMode: "single"
};

function loadBoardSettings() {
    try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            boardSettings = {
                pieceSet: ["neo", "icy-sea"].includes(parsed.pieceSet)
                    ? parsed.pieceSet
                    : "classic",
                preset: parsed.preset || "classic-green",
                lightColor: parsed.lightColor || "#eeeed2",
                darkColor: parsed.darkColor || "#769656",
                premoveMode: ["off", "single", "multi"].includes(parsed.premoveMode)
                    ? parsed.premoveMode
                    : (parsed.premoveEnabled === false ? "off" : "single")
            };
        }
    } catch (_) {
        // Bỏ qua lỗi đọc localStorage
    }
}

function saveBoardSettings() {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(boardSettings));
    } catch (_) {
        // Bỏ qua lỗi ghi localStorage
    }
}

function applySquareColorsToDom() {
    const texturedPreset = ["icy-sea", "wood"].includes(boardSettings.preset);
    document.documentElement.style.setProperty(
        "--light-square-color",
        texturedPreset ? "transparent" : boardSettings.lightColor
    );
    document.documentElement.style.setProperty(
        "--dark-square-color",
        texturedPreset ? "transparent" : boardSettings.darkColor
    );
    document.documentElement.style.setProperty(
        "--light-square-image",
        texturedPreset
            ? `url("../img/board/${boardSettings.preset}/light-square.png?v=4")`
            : "none"
    );
    document.documentElement.style.setProperty(
        "--dark-square-image",
        texturedPreset
            ? `url("../img/board/${boardSettings.preset}/dark-square.png?v=4")`
            : "none"
    );

    const lightHexEl = document.getElementById("setting-light-hex");
    const darkHexEl = document.getElementById("setting-dark-hex");
    if (lightHexEl) lightHexEl.textContent = boardSettings.lightColor;
    if (darkHexEl) darkHexEl.textContent = boardSettings.darkColor;
}

function createBoardConfig(position = "start") {
    return {
        draggable: true,
        position,
        moveSpeed: 180,
        snapbackSpeed: 0,
        snapSpeed: 0,
        appearSpeed: 0,
        trashSpeed: 0,
        pieceTheme: createVariantAwarePieceTheme(() => boardSettings.pieceSet),
        onDragStart,
        onDrop,
        onSnapEnd
    };
}

function updateLastMoveHighlight(moveObj, boardSelector = "#myBoard") {
    $(`${boardSelector} .square-55d63`).removeClass("last-move-square");
    document.querySelectorAll(`${boardSelector} .square-55d63`).forEach((square) => {
        square.style.removeProperty("--move-highlight-color");
    });
    document.querySelectorAll(`${boardSelector} .move-evaluation-icon`).forEach((icon) => icon.remove());
    if (!moveObj || !moveObj.from || !moveObj.to) return;

    const fromEl = document.querySelector(`${boardSelector} .square-${moveObj.from}`);
    const toEl = document.querySelector(`${boardSelector} .square-${moveObj.to}`);
    if (fromEl) fromEl.classList.add("last-move-square");
    if (toEl) toEl.classList.add("last-move-square");

    const moveIndex = customVerboseMoves.indexOf(moveObj);
    const analyzedMove = Array.isArray(reviewSummary.moves)
        ? reviewSummary.moves.find((move) => move?.index === moveIndex)
            || reviewSummary.moves[moveIndex]
        : null;
    if (!analyzedMove || !toEl) return;

    const highlightColor = MOVE_EVALUATION_COLORS[analyzedMove.category];
    if (highlightColor) {
        fromEl?.style.setProperty("--move-highlight-color", highlightColor);
        toEl.style.setProperty("--move-highlight-color", highlightColor);
    }

    const iconEl = document.createElement("img");
    iconEl.src = analyzedMove.iconSrc
        || `img/chess-review-icon/${analyzedMove.category}.png`;
    iconEl.alt = analyzedMove.category || "Move evaluation";
    iconEl.className = "move-evaluation-icon";
    toEl.appendChild(iconEl);
}

function rebuildBoardWithCurrentSettings() {
    const currentFen = getDisplayedBoardGame().fen();
    applySquareColorsToDom();

    if (arrowController && typeof arrowController.destroy === "function") {
        arrowController.destroy();
    }
    if (board && typeof board.destroy === "function") {
        board.destroy();
    }

    board = Chessboard("myBoard", createBoardConfig(currentFen));

    arrowController = attachRightClickArrows("#myBoard");
    applyBoardVariantVisuals();
    const displayedIdx = isReviewingHistory() ? viewMoveIndex : customVerboseMoves.length - 1;
    updateLastMoveHighlight(displayedIdx >= 0 ? customVerboseMoves[displayedIdx] : null);
    if (selectedSquare) {
        showLegalMovesForSquare(selectedSquare);
    }
}

function initBoardFlipButton() {
    const flipBtn = document.getElementById("btn-flip-board");
    const boardColumn = document.querySelector(".board-column");
    if (!flipBtn) return;

    flipBtn.addEventListener("click", () => {
        if (board && typeof board.flip === "function") {
            board.flip();
        }
        boardColumn?.classList.toggle("flipped");
        flipBtn.setAttribute(
            "aria-pressed",
            boardColumn?.classList.contains("flipped") ? "true" : "false"
        );
    });
}

function initSettingsModal() {
    loadBoardSettings();
    applySquareColorsToDom();

    const modalEl = document.getElementById("settings-modal");
    const openBtn = document.getElementById("btn-open-settings");
    const closeBtn = document.getElementById("btn-close-settings");
    const saveBtn = document.getElementById("btn-save-settings");
    const resetBtn = document.getElementById("btn-reset-settings");
    const pieceSetSelect = document.getElementById("setting-piece-set");
    const presetSelect = document.getElementById("setting-board-preset");
    const lightInput = document.getElementById("setting-light-color");
    const darkInput = document.getElementById("setting-dark-color");
    const premoveSelect = document.getElementById("setting-premove-mode");

    function syncInputsFromState() {
        if (pieceSetSelect) pieceSetSelect.value = boardSettings.pieceSet;
        if (presetSelect) presetSelect.value = boardSettings.preset;
        if (lightInput) lightInput.value = boardSettings.lightColor;
        if (darkInput) darkInput.value = boardSettings.darkColor;
        if (premoveSelect) premoveSelect.value = boardSettings.premoveMode;
        applySquareColorsToDom();
    }

    syncInputsFromState();

    openBtn?.addEventListener("click", () => {
        syncInputsFromState();
        modalEl?.classList.remove("hidden");
    });

    closeBtn?.addEventListener("click", () => {
        modalEl?.classList.add("hidden");
    });

    modalEl?.addEventListener("click", (e) => {
        if (e.target === modalEl) {
            modalEl.classList.add("hidden");
        }
    });

    presetSelect?.addEventListener("change", () => {
        const chosen = BOARD_COLOR_PRESETS[presetSelect.value];
        if (chosen && lightInput && darkInput) {
            lightInput.value = chosen.light;
            darkInput.value = chosen.dark;
            const lightHexEl = document.getElementById("setting-light-hex");
            const darkHexEl = document.getElementById("setting-dark-hex");
            if (lightHexEl) lightHexEl.textContent = chosen.light;
            if (darkHexEl) darkHexEl.textContent = chosen.dark;
        }
    });

    lightInput?.addEventListener("input", () => {
        if (presetSelect) presetSelect.value = "custom";
        const lightHexEl = document.getElementById("setting-light-hex");
        if (lightHexEl) lightHexEl.textContent = lightInput.value;
    });

    darkInput?.addEventListener("input", () => {
        if (presetSelect) presetSelect.value = "custom";
        const darkHexEl = document.getElementById("setting-dark-hex");
        if (darkHexEl) darkHexEl.textContent = darkInput.value;
    });

    saveBtn?.addEventListener("click", () => {
        boardSettings = {
            pieceSet: ["neo", "icy-sea"].includes(pieceSetSelect?.value)
                ? pieceSetSelect.value
                : "classic",
            preset: presetSelect?.value || "custom",
            lightColor: lightInput?.value || "#eeeed2",
            darkColor: darkInput?.value || "#769656",
            premoveMode: ["off", "single", "multi"].includes(premoveSelect?.value)
                ? premoveSelect.value
                : "single"
        };
        if (boardSettings.premoveMode === "off") {
            pendingPremoves = [];
            clearPremoveMarkers();
        } else if (boardSettings.premoveMode === "single" && pendingPremoves.length > 1) {
            pendingPremoves = pendingPremoves.slice(0, 1);
            showPremoveMarkers();
        }
        saveBoardSettings();
        rebuildBoardWithCurrentSettings();
        modalEl?.classList.add("hidden");
    });

    resetBtn?.addEventListener("click", () => {
        boardSettings = {
            pieceSet: "classic",
            preset: "classic-green",
            lightColor: "#eeeed2",
            darkColor: "#769656",
            premoveMode: "single"
        };
        pendingPremoves = [];
        clearPremoveMarkers();
        saveBoardSettings();
        syncInputsFromState();
        rebuildBoardWithCurrentSettings();
    });
}

function getCurrentMode() {
    const modeSelect = document.getElementById("game-mode");
    return modeSelect ? modeSelect.value : "standard";
}

function isReviewingHistory() {
    return viewMoveIndex !== null;
}

function getDisplayedBoardGame() {
    if (!isReviewingHistory()) {
        return game;
    }
    const clamped = Math.max(0, Math.min(viewMoveIndex, customVerboseMoves.length - 1));
    const fenAtStep = customVerboseMoves[clamped]?.fenAfter;
    if (fenAtStep) {
        return new Chess(fenAtStep);
    }
    return game;
}

function initCustomModeDropdown() {
    const nativeSelect = document.getElementById("game-mode");
    const triggerBtn = document.getElementById("custom-mode-trigger");
    const menuEl = document.getElementById("custom-mode-menu");
    const selectedIcon = document.getElementById("selected-mode-icon");
    const selectedText = document.getElementById("selected-mode-text");
    const optionBtns = document.querySelectorAll(".custom-mode-option");

    if (!nativeSelect || !triggerBtn || !menuEl) return;

    function syncSelectedVisual() {
        const currentVal = nativeSelect.value;
        optionBtns.forEach((btn) => {
            const isMatch = btn.dataset.value === currentVal;
            btn.classList.toggle("active", isMatch);
            if (isMatch) {
                if (selectedIcon && btn.dataset.icon) {
                    selectedIcon.src = btn.dataset.icon;
                }
                const labelSpan = btn.querySelector("span");
                if (selectedText && labelSpan) {
                    selectedText.textContent = labelSpan.textContent;
                    selectedText.setAttribute("data-i18n", labelSpan.getAttribute("data-i18n") || "");
                }
            }
        });
    }

    triggerBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        menuEl.classList.toggle("hidden");
    });

    optionBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const newVal = btn.dataset.value;
            menuEl.classList.add("hidden");
            nativeSelect.value = newVal;
            syncSelectedVisual();
            nativeSelect.dispatchEvent(new Event("change"));
        });
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest("#custom-mode-select")) {
            menuEl.classList.add("hidden");
        }
    });

    window.addEventListener("langchange", () => {
        syncSelectedVisual();
    });

    syncSelectedVisual();
}

function applyBoardVariantVisuals() {
    const mode = getCurrentMode();
    const boardEl = document.getElementById("myBoard");
    if (!boardEl) return;

    $("#myBoard .square-55d63").removeClass("koth-hill-square");
    $("#myBoard .king-check-badge").remove();

    if (mode === "koth") {
        for (const sq of KOTH_CENTER_SQUARES) {
            const sqEl = document.querySelector(`#myBoard .square-${sq}`);
            if (sqEl) sqEl.classList.add("koth-hill-square");
        }
    }

    if (mode === "threecheck") {
        const displayedGame = getDisplayedBoardGame();
        const boardMatrix = displayedGame.board();
        const files = ["a", "b", "c", "d", "e", "f", "g", "h"];

        const whiteRemaining = Math.max(0, 3 - blackChecks);
        const blackRemaining = Math.max(0, 3 - whiteChecks);

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const cell = boardMatrix[r][c];
                if (cell && cell.type === "k") {
                    const sqName = `${files[c]}${8 - r}`;
                    const sqEl = document.querySelector(`#myBoard .square-${sqName}`);
                    if (!sqEl) continue;

                    const remaining = cell.color === "w" ? whiteRemaining : blackRemaining;
                    const badge = document.createElement("span");
                    badge.className = "king-check-badge";
                    if (remaining <= 1) badge.classList.add("danger");
                    badge.textContent = String(remaining);
                    sqEl.appendChild(badge);
                }
            }
        }
    }
}

function clearLegalMoveMarkers() {
    $("#myBoard .square-55d63").removeClass("legal-dot capture-target-marker selected-square");
}

function clearSelectionAndMarkers() {
    selectedSquare = null;
    clearLegalMoveMarkers();
}

function clearPremoveMarkers() {
    $("#myBoard .square-55d63").removeClass("premove-square");
}

function canSetPremove() {
    return isMatchStarted
        && !isResigned
        && !isGameFinished
        && !isReviewingHistory()
        && game.turn() === "b"
        && boardSettings.premoveMode !== "off";
}

function showPremoveMarkers() {
    clearPremoveMarkers();
    pendingPremoves.forEach((premove) => {
        document.querySelector(`#myBoard .square-${premove.from}`)?.classList.add("premove-square");
        document.querySelector(`#myBoard .square-${premove.to}`)?.classList.add("premove-square");
    });
}

function syncPremoveBoardPosition() {
    if (!pendingPremoves.length) return;
    const validationGame = createPremoveValidationGame(true);
    if (!validationGame) return;
    board.position(validationGame.fen(), false);
    showPremoveMarkers();
}

function forceWhiteTurn(gameInstance) {
    const fenParts = gameInstance.fen().split(" ");
    fenParts[1] = "w";
    gameInstance.load(fenParts.join(" "));
}

function createPremoveValidationGame(includePendingQueue = true) {
    const fenParts = game.fen().split(" ");
    fenParts[1] = "w";
    const validationGame = new Chess(fenParts.join(" "));

    if (!includePendingQueue) return validationGame;

    const mode = getCurrentMode();
    for (const premove of pendingPremoves) {
        const move = tryMoveForMode(validationGame, premove, mode);
        if (!move) return null;
        forceWhiteTurn(validationGame);
    }

    return validationGame;
}

function isPremoveMoveLegal(from, to, includePendingQueue = true) {
    const validationGame = createPremoveValidationGame(includePendingQueue);
    if (!validationGame) return false;
    const piece = validationGame.get(from);
    if (!piece || piece.color !== "w") return false;
    return tryMoveForMode(
        validationGame,
        { from, to, promotion: "q" },
        getCurrentMode()
    ) !== null;
}

function setPendingPremove(from, to) {
    const mode = boardSettings.premoveMode;
    if (mode === "off" || !isPremoveMoveLegal(from, to, mode === "multi")) {
        handleIllegalMoveWhenChecked(game, "w");
        clearSelectionAndMarkers();
        return false;
    }

    const premove = { from, to };
    pendingPremoves = mode === "single"
        ? [premove]
        : [...pendingPremoves, premove];
    justSelectedByClickSquare = null;
    clearSelectionAndMarkers();
    syncPremoveBoardPosition();
    playSfx("premove");
    updateUI();
    return true;
}

function executePendingPremove() {
    if (!pendingPremoves.length) return;
    if (isGameFinished || isResigned || isReviewingHistory()) {
        pendingPremoves = [];
        clearPremoveMarkers();
        return;
    }
    const premove = pendingPremoves.shift();
    clearPremoveMarkers();
    if (!executeHumanMove(premove.from, premove.to)) {
        pendingPremoves = [];
        clearPremoveMarkers();
        return;
    }
    syncPremoveBoardPosition();
    if (isGameFinished) {
        pendingPremoves = [];
        clearPremoveMarkers();
        return;
    }
}

function showLegalMovesForSquare(square, allowPremove = false) {
    clearLegalMoveMarkers();
    if (!square || isGameFinished || (!allowPremove && isBotThinking)) return;

    const activeGame = allowPremove
        ? createPremoveValidationGame(boardSettings.premoveMode === "multi")
        : getDisplayedBoardGame();
    const pieceInfo = activeGame.get(square);
    if (!pieceInfo || pieceInfo.color !== "w") return;

    selectedSquare = square;
    const selectedEl = document.querySelector(`#myBoard .square-${square}`);
    if (selectedEl) selectedEl.classList.add("selected-square");

    const mode = getCurrentMode();
    const legalMoves = getLegalMovesForMode(activeGame, square, mode);

    for (const m of legalMoves) {
        const targetSquareEl = document.querySelector(`#myBoard .square-${m.to}`);
        if (!targetSquareEl) continue;

        const targetPiece = activeGame.get(m.to);
        const isCapture =
            Boolean(m.captured) ||
            String(m.flags || "").includes("c") ||
            String(m.flags || "").includes("e") ||
            Boolean(targetPiece && targetPiece.color !== pieceInfo.color);

        if (isCapture) {
            targetSquareEl.classList.add("capture-target-marker");
        } else {
            targetSquareEl.classList.add("legal-dot");
        }
    }
}

function recordMoveEntry(moveObj) {
    customVerboseMoves.push({
        ...moveObj,
        fenAfter: game.fen()
    });
}

function executeHumanMove(source, target) {
    if (isReviewingHistory() || !isMatchStarted || isResigned || isGameFinished || isBotThinking) {
        return false;
    }

    const mode = getCurrentMode();
    const move = tryMoveForMode(game, { from: source, to: target, promotion: "q" }, mode);

    if (move === null) {
        handleIllegalMoveWhenChecked(game, "w");
        return false;
    }

    recordMoveEntry(move);
    clearSelectionAndMarkers();
    board.position(game.fen(), false);
    lastRenderedMoveIndex = customVerboseMoves.length - 1;
    updateLastMoveHighlight(move);
    playMoveSfx(game, move);
    applyVariantCheck();
    applyBoardVariantVisuals();
    updateUI();
    evaluateGameEnd();

    if (isMatchStarted && !isResigned && !game.game_over() && !isVariantOver && !isGameFinished) {
        if (botMoveTimer) clearTimeout(botMoveTimer);
        botMoveTimer = window.setTimeout(makeBotMove, 250);
    }
    return true;
}

function onDragStart(source, piece) {
    if (isReviewingHistory() || !isMatchStarted || isResigned || game.game_over() || isVariantOver || isGameFinished) {
        return false;
    }
    if (piece.search(/^b/) !== -1) return false;

    const allowPremove = canSetPremove();
    if (game.turn() !== "w" && !allowPremove) return false;

    justSelectedByClickSquare = source;
    showLegalMovesForSquare(source, allowPremove);
    return true;
}

function onDrop(source, target) {
    if (isReviewingHistory() || !isMatchStarted || isResigned) {
        clearSelectionAndMarkers();
        return "snapback";
    }

    if (source === target) {
        selectedSquare = source;
        return "snapback";
    }

    if (canSetPremove()) {
        if (setPendingPremove(source, target)) return;
        return "snapback";
    }

    const mode = getCurrentMode();
    const move = tryMoveForMode(game, { from: source, to: target, promotion: "q" }, mode);

    if (move === null) {
        handleIllegalMoveWhenChecked(game, "w");
        clearSelectionAndMarkers();
        return "snapback";
    }

    recordMoveEntry(move);
    justSelectedByClickSquare = null;
    clearSelectionAndMarkers();
    lastRenderedMoveIndex = customVerboseMoves.length - 1;
    updateLastMoveHighlight(move);
    playMoveSfx(game, move);
    applyVariantCheck();
    applyBoardVariantVisuals();
    updateUI();
    evaluateGameEnd();

    if (isMatchStarted && !isResigned && !game.game_over() && !isVariantOver && !isGameFinished) {
        if (botMoveTimer) clearTimeout(botMoveTimer);
        botMoveTimer = window.setTimeout(makeBotMove, 250);
    }
}

function onSnapEnd() {
    if (!isReviewingHistory()) {
        if (pendingPremoves.length) {
            syncPremoveBoardPosition();
        } else {
            board.position(game.fen(), false);
        }
    }
    applyBoardVariantVisuals();
    if (selectedSquare) {
        showLegalMovesForSquare(selectedSquare);
    } else {
        clearLegalMoveMarkers();
    }
}

$(document).on("click", "#myBoard .square-55d63", function () {
    if (isGameFinished) return;

    const classList = this.className.split(/\s+/);
    const sqClass = classList.find((c) => /^square-[a-h][1-8]$/.test(c));
    if (!sqClass) return;
    const clickedSquare = sqClass.replace("square-", "");

    const activeGame = getDisplayedBoardGame();
    const mode = getCurrentMode();
    const allowPremove = canSetPremove();

    if (!isReviewingHistory() && isMatchStarted && !isResigned && allowPremove && selectedSquare && selectedSquare !== clickedSquare) {
        if (isPremoveMoveLegal(
            selectedSquare,
            clickedSquare,
            boardSettings.premoveMode === "multi"
        )) {
            justSelectedByClickSquare = null;
            setPendingPremove(selectedSquare, clickedSquare);
            return;
        }
    }

    if (!isReviewingHistory() && isMatchStarted && !isResigned && game.turn() === "w" && selectedSquare && selectedSquare !== clickedSquare) {
        const legalTargets = getLegalMovesForMode(game, selectedSquare, mode).map((m) => m.to);
        if (legalTargets.includes(clickedSquare)) {
            justSelectedByClickSquare = null;
            executeHumanMove(selectedSquare, clickedSquare);
            return;
        }
    }

    if (justSelectedByClickSquare === clickedSquare) {
        justSelectedByClickSquare = null;
        showLegalMovesForSquare(clickedSquare, allowPremove);
        return;
    }

    justSelectedByClickSquare = null;
    const pieceInfo = activeGame.get(clickedSquare);
    if (pieceInfo && pieceInfo.color === "w") {
        if (selectedSquare === clickedSquare) {
            clearSelectionAndMarkers();
        } else {
            showLegalMovesForSquare(clickedSquare, allowPremove);
        }
    } else {
        clearSelectionAndMarkers();
    }
});

function setPostMatchReviewVisible(show) {
    const box = document.getElementById("post-match-review-box");
    if (!box) return;
    if (show) box.classList.remove("hidden");
    else box.classList.add("hidden");
}

function syncActionButtonsState() {
    const resignBtn = document.getElementById("btn-resign");
    const undoBtn = document.getElementById("btn-undo");
    const canPlay = isMatchStarted && !isGameFinished && !isResigned;

    if (resignBtn) {
        resignBtn.disabled = !canPlay || isReviewAnalyzing;
    }
    if (undoBtn) {
        undoBtn.disabled = !canPlay || isBotThinking || isReviewAnalyzing || isReviewingHistory() || getCurrentMode() === "knightmare";
    }
}

async function syncEvalForSelectedMove(idx) {
    if (!isGameFinished) return;
    const moves = reviewSummary.moves || [];
    const analyzed = moves[idx];
    if (analyzed && typeof analyzed.whiteEvalAfter === "number") {
        applyWhiteCpToEvalBar(analyzed.whiteEvalAfter);
        return;
    }
    if (stockfish && !isReviewAnalyzing) {
        const fen = customVerboseMoves[idx]?.fenAfter || game.fen();
        const cp = await evaluateFenWithStockfish(stockfish, fen, 140);
        applyWhiteCpToEvalBar(cp);
    }
}

function renderBoardForCurrentView() {
    clearSelectionAndMarkers();

    const renderPosition = (fen, animate) => {
        if (boardRenderTimer) {
            window.clearTimeout(boardRenderTimer);
            board.position(fen, false);
        } else {
            board.position(fen, animate);
        }
        boardRenderTimer = window.setTimeout(() => {
            boardRenderTimer = null;
        }, 180);
    };

    if (viewMoveIndex === null || customVerboseMoves.length === 0) {
        const targetIdx = customVerboseMoves.length - 1;
        const shouldAnimate = Math.abs(targetIdx - lastRenderedMoveIndex) <= 2;
        renderPosition(game.fen(), shouldAnimate);
        lastRenderedMoveIndex = targetIdx;
        updateLastMoveHighlight(targetIdx >= 0 ? customVerboseMoves[targetIdx] : null);
        applyBoardVariantVisuals();
        if (isGameFinished) {
            evaluatePositionOnEnd();
        }
        return;
    }

    const clampedIndex = Math.max(0, Math.min(viewMoveIndex, customVerboseMoves.length - 1));
    viewMoveIndex = clampedIndex;
    const targetFen = customVerboseMoves[clampedIndex]?.fenAfter || game.fen();
    const shouldAnimate = Math.abs(clampedIndex - lastRenderedMoveIndex) <= 2;

    renderPosition(targetFen, shouldAnimate);
    lastRenderedMoveIndex = clampedIndex;
    updateLastMoveHighlight(customVerboseMoves[clampedIndex]);
    applyBoardVariantVisuals();
    syncEvalForSelectedMove(clampedIndex);
}

function jumpToMoveIndex(index) {
    const totalMoves = customVerboseMoves.length;
    if (totalMoves === 0) return;

    let playedMoveObj = null;

    if (index === null || index >= totalMoves - 1) {
        viewMoveIndex = null;
        playedMoveObj = customVerboseMoves[totalMoves - 1];
    } else {
        viewMoveIndex = Math.max(0, index);
        playedMoveObj = customVerboseMoves[viewMoveIndex];
    }

    playReplayMoveSfx(playedMoveObj);
    renderBoardForCurrentView();
    updateUI();
}

function syncResetButtonLabel() {
    const resetBtn = document.getElementById("btn-reset");
    if (!resetBtn) return;
    resetBtn.textContent = isMatchStarted ? t("resetBtn") : t("startGameBtn");
}

function renderPlayerAuthInfo() {
    const nameEl = document.getElementById("current-player-name");
    const syncEl = document.getElementById("auth-sync-status");
    const navBadge = document.getElementById("nav-user-badge");
    const sideLabel = t("whiteSide");

    if (currentUser) {
        const displayName = currentUser.displayName || currentUser.email.split("@")[0];
        nameEl.innerHTML = `${displayName} <span class="badge user">${sideLabel}</span>`;
        syncEl.textContent = t("syncConnected");
        if (navBadge) navBadge.textContent = `👤 ${displayName}`;
    } else {
        nameEl.innerHTML = `${t("guestName")} <span class="badge user">${sideLabel}</span>`;
        syncEl.textContent = t("syncGuest");
        if (navBadge) navBadge.textContent = `👤 ${t("guestName")}`;
    }
}

onAuthStateChanged(auth, (user) => {
    currentUser = user;
    renderPlayerAuthInfo();
});

async function initStockfish() {
    try {
        const response = await fetch("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js");
        const scriptText = await response.text();
        const blob = new Blob([scriptText], { type: "application/javascript" });
        stockfish = new Worker(URL.createObjectURL(blob));

        stockfish.onmessage = function (event) {
            const line = event.data;

            if (line.includes("score cp") || line.includes("score mate")) {
                updateEvalBarUI(line, game.turn());
            }

            if (
                !isReviewAnalyzing &&
                line.startsWith("bestmove") &&
                game.turn() === "b" &&
                isMatchStarted &&
                !isGameFinished &&
                !isResigned
            ) {
                const bestMove = line.split(" ")[1];
                let move = null;

                if (bestMove && bestMove !== "(none)") {
                    const from = bestMove.substring(0, 2);
                    const to = bestMove.substring(2, 4);
                    const promotion = bestMove.length > 4 ? bestMove[4] : "q";
                    move = game.move({ from, to, promotion });
                }

                if (!move) {
                    const legalBlackMoves = game.moves({ verbose: true });
                    if (legalBlackMoves.length > 0) {
                        const fallback = legalBlackMoves[0];
                        move = game.move({
                            from: fallback.from,
                            to: fallback.to,
                            promotion: fallback.promotion || "q"
                        });
                    }
                }

                if (move) {
                    recordMoveEntry(move);
                    if (!isReviewingHistory()) {
                        board.position(game.fen(), false);
                        lastRenderedMoveIndex = customVerboseMoves.length - 1;
                        updateLastMoveHighlight(move);
                    }
                    playMoveSfx(game, move);
                }

                isBotThinking = false;
                document.getElementById("bot-status").textContent = t("botWaiting");

                applyVariantCheck();
                applyBoardVariantVisuals();
                updateUI();
                evaluateGameEnd();
                executePendingPremove();
            }
        };

        stockfish.postMessage("uci");
    } catch (err) {
        console.error("Không thể khởi tạo Stockfish Worker:", err);
    }
}

function evaluatePositionOnEnd() {
    if (!stockfish || isReviewAnalyzing) return;
    stockfish.postMessage("stop");
    stockfish.postMessage(`position fen ${game.fen()}`);
    stockfish.postMessage("go depth 14");
}

function makeBotMove() {
    if (!isMatchStarted || isResigned || isReviewAnalyzing || !stockfish || game.game_over() || isVariantOver || isGameFinished) {
        return;
    }
    isBotThinking = true;
    document.getElementById("bot-status").textContent = t("botThinking");
    syncActionButtonsState();
    const skillLevel = document.getElementById("bot-level").value;

    stockfish.postMessage("stop");
    stockfish.postMessage(`setoption name Skill Level value ${skillLevel}`);
    stockfish.postMessage(`position fen ${game.fen()}`);
    stockfish.postMessage("go movetime 700");
}

function applyVariantCheck() {
    const mode = getCurrentMode();
    if (isVariantOver) return;

    const result = evaluateVariantState({ mode, game, whiteChecks, blackChecks });
    whiteChecks = result.whiteChecks;
    blackChecks = result.blackChecks;
    isVariantOver = result.isVariantOver;
    variantWinner = result.variantWinner;
}

function getCapturedKingWinner() {
    const boardMatrix = game.board();
    let hasWhiteKing = false;
    let hasBlackKing = false;

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = boardMatrix[r][c];
            if (!cell) continue;
            if (cell.type === "k" && cell.color === "w") hasWhiteKing = true;
            if (cell.type === "k" && cell.color === "b") hasBlackKing = true;
        }
    }

    if (!hasWhiteKing && hasBlackKing) return "b";
    if (!hasBlackKing && hasWhiteKing) return "w";
    return null;
}

async function saveMatchToFirestore(outcomeType, resultText) {
    const activeUser = currentUser || auth.currentUser;
    if (!activeUser || matchSaved) return;
    matchSaved = true;

    const modeSelect = document.getElementById("game-mode");
    const modeLabel = modeSelect.options[modeSelect.selectedIndex].text;
    const botLevel = document.getElementById("bot-level").value;
    const movesCount = customVerboseMoves.length;
    const resultClass = outcomeType === "win" ? "win" : (outcomeType === "loss" ? "loss" : "draw");

    const matchRecord = {
        modeLabel,
        botLevel,
        movesCount,
        resultText,
        resultClass,
        verboseMoves: [...customVerboseMoves],
        playedAt: Date.now()
    };

    try {
        const storageKey = `illegal_chess_profile_${activeUser.uid}`;
        const raw = localStorage.getItem(storageKey);
        const localData = raw
            ? JSON.parse(raw)
            : {
                email: activeUser.email || "",
                displayName: activeUser.displayName || (activeUser.email ? activeUser.email.split("@")[0] : "Player"),
                gamesPlayed: 0,
                gamesWon: 0,
                matches: []
            };
        localData.gamesPlayed = (localData.gamesPlayed || 0) + 1;
        localData.gamesWon = (localData.gamesWon || 0) + (outcomeType === "win" ? 1 : 0);
        localData.matches = [...(localData.matches || []), matchRecord];
        localStorage.setItem(storageKey, JSON.stringify(localData));
    } catch (_) {
        // Bỏ qua lỗi ghi localStorage
    }

    const userRef = doc(db, "users", activeUser.uid);
    try {
        await setDoc(userRef, {
            gamesPlayed: increment(1),
            gamesWon: increment(outcomeType === "win" ? 1 : 0),
            matches: arrayUnion(matchRecord)
        }, { merge: true });
    } catch (err) {
        console.warn("Không thể đồng bộ Firestore lúc này (đã lưu local):", err.message);
    }
}

function persistReviewPayload() {
    const modeSelect = document.getElementById("game-mode");
    const modeLabel = modeSelect.options[modeSelect.selectedIndex].text;
    const botLevel = document.getElementById("bot-level").value;
    const playerName = currentUser
        ? (currentUser.displayName || currentUser.email.split("@")[0])
        : t("guestName");

    saveReviewSessionPayload({
        modeLabel,
        botLevel,
        playerName,
        statusText: getStatusMessage(),
        verboseMoves: customVerboseMoves,
        summary: reviewSummary
    });
}

async function runBackgroundReviewAnalysis() {
    if (!customVerboseMoves.length || isReviewAnalyzing || getCurrentMode() === "knightmare") return;

    isReviewAnalyzing = true;
    try {
        reviewSummary = await analyzeFullGameWithStockfish({
            stockfish,
            verboseHistory: customVerboseMoves,
            onBrilliant: playBrilliantSfx
        });
        persistReviewPayload();
    } finally {
        isReviewAnalyzing = false;
        updateUI();
        const displayedIdx = isReviewingHistory() ? viewMoveIndex : customVerboseMoves.length - 1;
        updateLastMoveHighlight(displayedIdx >= 0 ? customVerboseMoves[displayedIdx] : null);
        if (isGameFinished && viewMoveIndex === null) {
            evaluatePositionOnEnd();
        }
    }
}

async function finalizeMatch({ outcomeType, resultText }) {
    if (isGameFinished) return;

    clearAllGameTimersAndEngine();
    clearSelectionAndMarkers();
    isBotThinking = false;
    isGameFinished = true;
    isMatchStarted = false;

    playSfx("gameEnd");
    document.getElementById("bot-status").textContent = t("botWaiting");
    syncResetButtonLabel();
    syncActionButtonsState();
    setEvalBarVisible(true, true);
    setPostMatchReviewVisible(customVerboseMoves.length > 0 && getCurrentMode() !== "knightmare");
    evaluatePositionOnEnd();

    persistReviewPayload();
    await saveMatchToFirestore(outcomeType, resultText);
    syncActionButtonsState();
    runBackgroundReviewAnalysis();
}

function evaluateGameEnd() {
    const capturedWinner = getCapturedKingWinner();
    const ended = isResigned || isVariantOver || Boolean(capturedWinner) || game.game_over();
    if (!ended || isGameFinished) return;

    let outcomeType = "draw";
    let resultText = t("resultDraw");

    if (isResigned) {
        outcomeType = "loss";
        resultText = t("resultLoss");
    } else if (capturedWinner) {
        outcomeType = capturedWinner === "w" ? "win" : "loss";
        resultText = capturedWinner === "w" ? t("resultWin") : t("resultLoss");
    } else if (isVariantOver) {
        outcomeType = variantWinner === "w" ? "win" : "loss";
        resultText = variantWinner === "w" ? t("resultWin") : t("resultLoss");
    } else if (game.in_checkmate()) {
        outcomeType = game.turn() === "b" ? "win" : "loss";
        resultText = game.turn() === "b" ? t("resultWin") : t("resultLoss");
    }

    finalizeMatch({ outcomeType, resultText });
}

function handleResign() {
    if (!isMatchStarted || isGameFinished || isResigned || isReviewAnalyzing) return;
    isResigned = true;
    viewMoveIndex = null;
    renderBoardForCurrentView();
    updateUI();
    evaluateGameEnd();
}

function getStatusMessage() {
    const mode = getCurrentMode();

    if (!isMatchStarted && !isGameFinished) {
        return t("readyToStart");
    }

    if (isResigned) {
        return t("resignedLoss");
    }

    const capturedWinner = getCapturedKingWinner();
    if (capturedWinner) {
        return capturedWinner === "w"
            ? `${t("resultWin")} — Vua Đen đã bị ăn!`
            : `${t("resultLoss")} — Vua Trắng đã bị ăn!`;
    }

    if (isVariantOver) {
        if (mode === "koth") {
            return variantWinner === "w" ? t("kothWinWhite") : t("kothWinBlack");
        }

        return variantWinner === "w" ? t("threeCheckWinWhite") : t("threeCheckWinBlack");
    }

    if (game.in_checkmate()) {
        return game.turn() === "w" ? t("checkmateWinBlack") : t("checkmateWinWhite");
    }

    if (game.in_draw()) {
        return t("drawGame");
    }

    if (pendingPremoves.length) {
        return t("premoveSet")(pendingPremoves.length);
    }

    const baseTurn = game.turn() === "w" ? t("turnWhite") : t("turnBlackBot");
    const checkSuffix = game.in_check() ? t("inCheckSuffix") : "";
    const extra = mode === "threecheck" ? t("checksCounter")(whiteChecks, blackChecks) : "";
    return `${baseTurn}${checkSuffix}${extra}`;
}

function renderReplayControls(history) {
    const banner = document.getElementById("replay-banner");
    const bannerText = document.getElementById("replay-banner-text");
    const prevBtn = document.getElementById("btn-replay-prev");
    const nextBtn = document.getElementById("btn-replay-next");
    const total = history.length;

    if (isReviewingHistory() && total > 0) {
        banner.classList.remove("hidden");
        const moveSan = history[viewMoveIndex];
        bannerText.textContent = t("replayViewingMove")(moveSan, viewMoveIndex + 1);
    } else {
        banner.classList.add("hidden");
    }

    if (prevBtn) {
        const currentIdx = isReviewingHistory() ? viewMoveIndex : total;
        prevBtn.disabled = total === 0 || currentIdx <= 0;
    }

    if (nextBtn) {
        nextBtn.disabled = !isReviewingHistory();
    }
}

function buildMoveCellButton(moveIndex, sanText) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "move-cell";
    if (viewMoveIndex === moveIndex) btn.classList.add("active-move");

    const labelSpan = document.createElement("span");
    labelSpan.textContent = sanText;
    btn.appendChild(labelSpan);

    const analyzedMove = Array.isArray(reviewSummary.moves)
        ? reviewSummary.moves.find((move) => move?.index === moveIndex)
            || reviewSummary.moves[moveIndex]
        : null;
    if (analyzedMove) {
        const iconImg = document.createElement("img");
        iconImg.src = analyzedMove.iconSrc
            || `img/chess-review-icon/${analyzedMove.category}.png`;
        iconImg.alt = analyzedMove.category;
        iconImg.className = "move-tag-img";
        iconImg.onerror = () => {
            const fallbackBadge = document.createElement("span");
            fallbackBadge.className = `move-tag ${analyzedMove.cssClass}`;
            fallbackBadge.textContent = analyzedMove.symbol;
            iconImg.replaceWith(fallbackBadge);
        };
        btn.appendChild(iconImg);
    }

    btn.addEventListener("click", () => jumpToMoveIndex(moveIndex));
    return btn;
}

function updateUI() {
    document.getElementById("status").textContent = getStatusMessage();

    const history = customVerboseMoves.map((m) => m.san);
    const historyContainer = document.getElementById("move-history");
    historyContainer.innerHTML = "";

    for (let i = 0; i < history.length; i += 2) {
        const row = document.createElement("div");
        row.className = "move-row";

        const numSpan = document.createElement("span");
        numSpan.className = "move-num";
        numSpan.textContent = `${Math.floor(i / 2) + 1}.`;
        row.appendChild(numSpan);

        row.appendChild(buildMoveCellButton(i, history[i] || ""));

        if (history[i + 1]) {
            row.appendChild(buildMoveCellButton(i + 1, history[i + 1]));
        } else {
            row.appendChild(document.createElement("span"));
        }

        historyContainer.appendChild(row);
    }

    if (!isReviewingHistory()) {
        historyContainer.scrollTop = historyContainer.scrollHeight;
    }

    renderReplayControls(history);
    syncActionButtonsState();
}

loadBoardSettings();
applySquareColorsToDom();

board = Chessboard("myBoard", createBoardConfig("start"));
arrowController = attachRightClickArrows("#myBoard");
initLangSwitcher();
initSfxUnlock();
initCustomModeDropdown();
initSettingsModal();
initBoardFlipButton();
setEvalBarVisible(false, false);
setPostMatchReviewVisible(false);
syncResetButtonLabel();
applyBoardVariantVisuals();
updateUI();
initStockfish();

window.addEventListener("langchange", () => {
    applyStaticTranslations();
    renderPlayerAuthInfo();
    syncResetButtonLabel();
    document.getElementById("bot-status").textContent = isBotThinking ? t("botThinking") : t("botWaiting");
    setEvalBarVisible(isGameFinished, isGameFinished);
    setPostMatchReviewVisible(isGameFinished && customVerboseMoves.length > 0 && getCurrentMode() !== "knightmare");
    updateUI();
});

function clearAllGameTimersAndEngine() {
    if (botMoveTimer) {
        clearTimeout(botMoveTimer);
        botMoveTimer = null;
    }
    if (stockfish) {
        stockfish.postMessage("stop");
    }
}

function resetGameState({ startNow }) {
    clearAllGameTimersAndEngine();
    clearSelectionAndMarkers();
    if (arrowController) arrowController.clearArrows();
    isReviewAnalyzing = false;
    reviewSummary = createEmptyReviewSummary();
    customVerboseMoves = [];
    pendingPremoves = [];
    clearPremoveMarkers();
    game.reset();
    lastRenderedMoveIndex = -1;
    board.position("start", false);
    updateLastMoveHighlight(null);
    viewMoveIndex = null;
    isMatchStarted = Boolean(startNow);
    isBotThinking = false;
    isGameFinished = false;
    isResigned = false;
    isVariantOver = false;
    variantWinner = null;
    whiteChecks = 0;
    blackChecks = 0;
    matchSaved = false;

    if (isMatchStarted) {
        playSfx("gameStart");
    }

    document.getElementById("bot-status").textContent = t("botWaiting");
    setEvalBarVisible(false, false);
    setPostMatchReviewVisible(false);
    syncResetButtonLabel();
    applyBoardVariantVisuals();
    updateUI();
}

document.getElementById("btn-reset").addEventListener("click", () => resetGameState({ startNow: true }));
document.getElementById("game-mode").addEventListener("change", () => {
    resetGameState({ startNow: false });
    rebuildBoardWithCurrentSettings();
});
document.getElementById("bot-level").addEventListener("change", (e) => {
    document.getElementById("bot-badge").textContent = `Lvl ${e.target.value}`;
});

document.getElementById("btn-resign").addEventListener("click", handleResign);

document.getElementById("btn-go-review-page")?.addEventListener("click", () => {
    persistReviewPayload();
    window.location.href = "review.html";
});

document.getElementById("btn-undo").addEventListener("click", () => {
    if (isReviewAnalyzing || isReviewingHistory() || !isMatchStarted || isResigned || isBotThinking || isGameFinished || getCurrentMode() === "knightmare") {
        return;
    }
    clearAllGameTimersAndEngine();
    game.undo();
    game.undo();
    customVerboseMoves.splice(-2, 2);
    viewMoveIndex = null;
    renderBoardForCurrentView();
    updateUI();
});

document.getElementById("btn-replay-prev").addEventListener("click", () => {
    const total = customVerboseMoves.length;
    if (total === 0) return;
    const currentIdx = isReviewingHistory() ? viewMoveIndex : total - 1;
    jumpToMoveIndex(Math.max(0, currentIdx - 1));
});

document.getElementById("btn-replay-next").addEventListener("click", () => {
    if (!isReviewingHistory()) return;
    jumpToMoveIndex(viewMoveIndex + 1);
});

window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (
        target.matches("input, textarea, select")
        || target.isContentEditable
    )) return;

    if (event.key === "ArrowLeft") {
        event.preventDefault();
        const total = customVerboseMoves.length;
        if (total === 0) return;
        const currentIdx = isReviewingHistory() ? viewMoveIndex : total - 1;
        jumpToMoveIndex(Math.max(0, currentIdx - 1));
    } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!isReviewingHistory()) return;
        jumpToMoveIndex(viewMoveIndex + 1);
    }
});

let boardResizeTimer = null;
window.addEventListener("resize", () => {
    if (!board || typeof board.resize !== "function") return;
    if (boardResizeTimer) clearTimeout(boardResizeTimer);
    boardResizeTimer = window.setTimeout(() => {
        board.resize();
        applyBoardVariantVisuals();
        const displayedIdx = isReviewingHistory() ? viewMoveIndex : customVerboseMoves.length - 1;
        updateLastMoveHighlight(displayedIdx >= 0 ? customVerboseMoves[displayedIdx] : null);
        arrowController?.refreshAnnotations?.();
        if (selectedSquare) {
            showLegalMovesForSquare(selectedSquare);
        }
    }, 80);
});

document.getElementById("btn-exit-replay").addEventListener("click", () => {
    jumpToMoveIndex(null);
});