import { auth, onAuthStateChanged } from "./firebase-config.js";
import { t, initLangSwitcher, applyStaticTranslations } from "./i18n.js";
import {
    createEmptyReviewSummary,
    analyzeFullGameWithStockfish,
    applyWhiteCpToEvalBar,
    evaluateFenWithStockfish,
    loadReviewSessionPayload,
    saveReviewSessionPayload,
    renderGameReviewUI,
    MOVE_EVALUATION_COLORS
} from "./game-review.js?v=4";
import {
    playReplayMoveSfx,
    playBrilliantSfx,
    initSfxUnlock
} from "./sound-effects.js?v=3";
import { attachRightClickArrows } from "./board-arrows.js";

const SETTINGS_STORAGE_KEY = "illegal_chess_board_settings";

function applySavedThemeSettings() {
    let pieceSet = "classic";
    let lightColor = "#eeeed2";
    let darkColor = "#769656";
    let preset = "classic-green";

    try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.pieceSet === "neo" || parsed.pieceSet === "icy-sea") {
                pieceSet = parsed.pieceSet;
            }
            if (parsed.lightColor) lightColor = parsed.lightColor;
            if (parsed.darkColor) darkColor = parsed.darkColor;
            if (parsed.preset) preset = parsed.preset;
        }
    } catch (_) {
        // Dùng mặc định nếu không đọc được localStorage
    }

    const texturedPreset = ["icy-sea", "wood"].includes(preset);
    document.documentElement.style.setProperty(
        "--light-square-color",
        texturedPreset ? "transparent" : lightColor
    );
    document.documentElement.style.setProperty(
        "--dark-square-color",
        texturedPreset ? "transparent" : darkColor
    );
    document.documentElement.style.setProperty(
        "--light-square-image",
        texturedPreset
            ? `url("../img/board/${preset}/light-square.png?v=4")`
            : "none"
    );
    document.documentElement.style.setProperty(
        "--dark-square-image",
        texturedPreset
            ? `url("../img/board/${preset}/dark-square.png?v=4")`
            : "none"
    );

    return { pieceSet, lightColor, darkColor };
}

const themeSettings = applySavedThemeSettings();

let reviewBoard = null;
let stockfish = null;
let payload = loadReviewSessionPayload();
let summary = payload?.summary || createEmptyReviewSummary();
let verboseMoves = Array.isArray(payload?.verboseMoves) ? payload.verboseMoves : [];
let viewMoveIndex = verboseMoves.length > 0 ? verboseMoves.length - 1 : null;
let lastRenderedMoveIndex = viewMoveIndex ?? -1;
let isAnalyzing = false;
let reviewRenderTimer = null;

function updateReviewLastMoveHighlight(moveObj) {
    $("#reviewBoard .square-55d63").removeClass("last-move-square");
    document.querySelectorAll("#reviewBoard .square-55d63").forEach((square) => {
        square.style.removeProperty("--move-highlight-color");
    });
    document.querySelectorAll("#reviewBoard .move-evaluation-icon").forEach((icon) => icon.remove());
    if (!moveObj || !moveObj.from || !moveObj.to) return;

    const fromEl = document.querySelector(`#reviewBoard .square-${moveObj.from}`);
    const toEl = document.querySelector(`#reviewBoard .square-${moveObj.to}`);
    if (fromEl) fromEl.classList.add("last-move-square");
    if (toEl) toEl.classList.add("last-move-square");

    const analyzedMove = Array.isArray(summary.moves)
        ? summary.moves.find((move) => move?.index === viewMoveIndex)
            || summary.moves[viewMoveIndex]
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

onAuthStateChanged(auth, (user) => {
    const badge = document.getElementById("review-nav-user-badge");
    if (!badge) return;
    if (user) {
        const name = user.displayName || user.email.split("@")[0];
        badge.textContent = `👤 ${name}`;
    } else {
        badge.textContent = `👤 ${t("guestName")}`;
    }
});

function initStockfishWorker() {
    return fetch("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js")
        .then((res) => res.text())
        .then((code) => {
            const blob = new Blob([code], { type: "application/javascript" });
            stockfish = new Worker(URL.createObjectURL(blob));
            stockfish.postMessage("uci");
            return stockfish;
        })
        .catch((err) => {
            console.error("Không thể khởi tạo Stockfish trên trang Review:", err);
            return null;
        });
}

function getFenAtMoveIndex(idx) {
    const tempGame = new Chess();
    if (idx === null || idx < 0) return tempGame.fen();
    const limit = Math.min(idx, verboseMoves.length - 1);
    for (let i = 0; i <= limit; i++) {
        if (verboseMoves[i]?.fenAfter) {
            tempGame.load(verboseMoves[i].fenAfter);
        } else {
            tempGame.move(verboseMoves[i]);
        }
    }
    return tempGame.fen();
}

async function syncEvalBarAtIndex(idx) {
    if (idx === null || idx < 0) {
        applyWhiteCpToEvalBar(summary.initialWhiteEval || 0);
        return;
    }
    const analyzed = summary.moves?.[idx];
    if (analyzed && typeof analyzed.whiteEvalAfter === "number") {
        applyWhiteCpToEvalBar(analyzed.whiteEvalAfter);
        return;
    }
    if (stockfish && !isAnalyzing) {
        const fen = getFenAtMoveIndex(idx);
        const cp = await evaluateFenWithStockfish(stockfish, fen, 140);
        applyWhiteCpToEvalBar(cp);
    }
}

function renderReplayBanner() {
    const banner = document.getElementById("replay-banner");
    const bannerText = document.getElementById("replay-banner-text");
    const prevBtn = document.getElementById("btn-replay-prev");
    const nextBtn = document.getElementById("btn-replay-next");
    const total = verboseMoves.length;

    if (total > 0 && viewMoveIndex !== null && viewMoveIndex < total - 1) {
        banner?.classList.remove("hidden");
        const san = verboseMoves[viewMoveIndex]?.san || "";
        if (bannerText) {
            bannerText.textContent = t("replayViewingMove")(san, viewMoveIndex + 1);
        }
    } else {
        banner?.classList.add("hidden");
    }

    if (prevBtn) prevBtn.disabled = total === 0 || viewMoveIndex === null || viewMoveIndex <= 0;
    if (nextBtn) nextBtn.disabled = total === 0 || viewMoveIndex === null || viewMoveIndex >= total - 1;
}

function buildMoveCellButton(moveIndex, sanText) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "move-cell";
    if (viewMoveIndex === moveIndex) btn.classList.add("active-move");

    const labelSpan = document.createElement("span");
    labelSpan.textContent = sanText;
    btn.appendChild(labelSpan);

    const analyzedMove = Array.isArray(summary.moves)
        ? summary.moves.find((move) => move?.index === moveIndex)
            || summary.moves[moveIndex]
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

    btn.addEventListener("click", () => jumpToMove(moveIndex));
    return btn;
}

function renderMoveHistoryList() {
    const container = document.getElementById("move-history");
    if (!container) return;
    container.innerHTML = "";

    for (let i = 0; i < verboseMoves.length; i += 2) {
        const row = document.createElement("div");
        row.className = "move-row";

        const numSpan = document.createElement("span");
        numSpan.className = "move-num";
        numSpan.textContent = `${Math.floor(i / 2) + 1}.`;
        row.appendChild(numSpan);

        row.appendChild(buildMoveCellButton(i, verboseMoves[i]?.san || ""));

        if (verboseMoves[i + 1]) {
            row.appendChild(buildMoveCellButton(i + 1, verboseMoves[i + 1].san));
        } else {
            row.appendChild(document.createElement("span"));
        }

        container.appendChild(row);
    }

    renderReplayBanner();
    updateReviewLastMoveHighlight(viewMoveIndex !== null ? verboseMoves[viewMoveIndex] : null);
}

function jumpToMove(idx) {
    if (!verboseMoves.length) return;
    const clamped = Math.max(0, Math.min(idx, verboseMoves.length - 1));
    const shouldAnimate = Math.abs(clamped - lastRenderedMoveIndex) <= 2;
    viewMoveIndex = clamped;
    lastRenderedMoveIndex = clamped;

    playReplayMoveSfx(verboseMoves[clamped]);
    const analyzedMove = Array.isArray(summary.moves)
        ? summary.moves.find((move) => move?.index === clamped)
            || summary.moves[clamped]
        : null;
    if (analyzedMove?.category === "brilliant") {
        playBrilliantSfx();
    }
    const fen = getFenAtMoveIndex(clamped);
    if (reviewRenderTimer) {
        window.clearTimeout(reviewRenderTimer);
        reviewBoard?.position(fen, false);
    } else {
        reviewBoard?.position(fen, shouldAnimate);
    }
    reviewRenderTimer = window.setTimeout(() => {
        reviewRenderTimer = null;
    }, 180);
    updateReviewLastMoveHighlight(verboseMoves[clamped]);
    syncEvalBarAtIndex(clamped);
    renderMoveHistoryList();
}

async function ensureAnalyzed() {
    if (!verboseMoves.length || isAnalyzing) return;
    if (summary.status === "done" && summary.moves?.length === verboseMoves.length) {
        renderGameReviewUI(summary, true);
        renderMoveHistoryList();
        syncEvalBarAtIndex(viewMoveIndex);
        return;
    }

    isAnalyzing = true;
    const sf = stockfish || (await initStockfishWorker());
    summary = await analyzeFullGameWithStockfish({
        stockfish: sf,
        verboseHistory: verboseMoves,
        onProgress: (partial) => {
            summary = partial;
            renderGameReviewUI(summary, false);
            renderMoveHistoryList();
        }
    });
    isAnalyzing = false;

    if (payload) {
        payload.summary = summary;
        saveReviewSessionPayload(payload);
    }

    renderGameReviewUI(summary, true);
    renderMoveHistoryList();
    syncEvalBarAtIndex(viewMoveIndex);
}

function initPage() {
    initSfxUnlock();
    initLangSwitcher();

    const emptyState = document.getElementById("empty-review-state");
    const activeLayout = document.getElementById("review-active-layout");

    if (!payload || !verboseMoves.length) {
        emptyState?.classList.remove("hidden");
        activeLayout?.classList.add("hidden");
        return;
    }

    emptyState?.classList.add("hidden");
    activeLayout?.classList.remove("hidden");

    const botBadge = document.getElementById("review-bot-badge");
    const matchMeta = document.getElementById("review-match-meta");
    const playerNameEl = document.getElementById("review-player-name");
    const resultTextEl = document.getElementById("review-result-text");

    if (botBadge) botBadge.textContent = `Lvl ${payload.botLevel || 5}`;
    if (matchMeta) matchMeta.textContent = `${payload.modeLabel || "Standard Chess"} • ${verboseMoves.length} moves`;
    if (playerNameEl) {
        playerNameEl.innerHTML = `${payload.playerName || t("guestName")} <span class="badge user">${t("whiteSide")}</span>`;
    }
    if (resultTextEl) resultTextEl.textContent = payload.statusText || "";

    reviewBoard = Chessboard("reviewBoard", {
        draggable: false,
        position: getFenAtMoveIndex(viewMoveIndex),
        moveSpeed: 180,
        appearSpeed: 140,
        trashSpeed: 90,
        pieceTheme: (piece) => `img/chess-pieces/${themeSettings.pieceSet}/${piece.toLowerCase()}.png`
    });
    updateReviewLastMoveHighlight(viewMoveIndex !== null ? verboseMoves[viewMoveIndex] : null);
    const reviewArrowController = attachRightClickArrows("#reviewBoard");

    let reviewResizeTimer = null;
    window.addEventListener("resize", () => {
        if (!reviewBoard || typeof reviewBoard.resize !== "function") return;
        if (reviewResizeTimer) clearTimeout(reviewResizeTimer);
        reviewResizeTimer = window.setTimeout(() => {
            reviewBoard.resize();
            updateReviewLastMoveHighlight(viewMoveIndex !== null ? verboseMoves[viewMoveIndex] : null);
            reviewArrowController?.refreshAnnotations?.();
        }, 80);
    });

    renderGameReviewUI(summary, summary.status === "done");
    renderMoveHistoryList();

    document.getElementById("btn-start-review")?.addEventListener("click", () => {
        if (verboseMoves.length > 0) {
            jumpToMove(0);
        }
    });

    document.getElementById("btn-replay-prev")?.addEventListener("click", () => {
        if (viewMoveIndex === null) return;
        jumpToMove(Math.max(0, viewMoveIndex - 1));
    });

    document.getElementById("btn-replay-next")?.addEventListener("click", () => {
        if (viewMoveIndex === null) return;
        jumpToMove(Math.min(verboseMoves.length - 1, viewMoveIndex + 1));
    });

    document.getElementById("btn-exit-replay")?.addEventListener("click", () => {
        jumpToMove(verboseMoves.length - 1);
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
            if (viewMoveIndex === null) return;
            jumpToMove(Math.max(0, viewMoveIndex - 1));
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            if (viewMoveIndex === null) return;
            jumpToMove(Math.min(verboseMoves.length - 1, viewMoveIndex + 1));
        }
    });

    window.addEventListener("langchange", () => {
        applyStaticTranslations();
        renderGameReviewUI(summary, summary.status === "done");
        renderMoveHistoryList();
    });

    ensureAnalyzed();
}

initPage();