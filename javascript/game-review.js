import { t } from "./i18n.js";

const REVIEW_ICON_BASE = "img/chess-review-icon";
export const REVIEW_STORAGE_KEY = "chess_last_game_review_v1";

const PIECE_VALUES = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 0
};

export const REVIEW_CATEGORIES = [
    { key: "brilliant", labelKey: "catBrilliant", symbol: "!!", cssClass: "cat-brilliant", iconSrc: `${REVIEW_ICON_BASE}/brilliant.png` },
    { key: "great", labelKey: "catGreat", symbol: "!", cssClass: "cat-great", iconSrc: `${REVIEW_ICON_BASE}/great.png` },
    { key: "best", labelKey: "catBest", symbol: "★", cssClass: "cat-best", iconSrc: `${REVIEW_ICON_BASE}/best.png` },
    { key: "excellent", labelKey: "catExcellent", symbol: "👍", cssClass: "cat-excellent", iconSrc: `${REVIEW_ICON_BASE}/excellent.png` },
    { key: "good", labelKey: "catGood", symbol: "✓", cssClass: "cat-good", iconSrc: `${REVIEW_ICON_BASE}/good.png` },
    { key: "book", labelKey: "catBook", symbol: "📖", cssClass: "cat-book", iconSrc: `${REVIEW_ICON_BASE}/book.png` },
    { key: "inaccuracy", labelKey: "catInaccuracy", symbol: "?!", cssClass: "cat-inaccuracy", iconSrc: `${REVIEW_ICON_BASE}/inaccuracy.png` },
    { key: "mistake", labelKey: "catMistake", symbol: "?", cssClass: "cat-mistake", iconSrc: `${REVIEW_ICON_BASE}/mistake.png` },
    { key: "miss", labelKey: "catMiss", symbol: "✕", cssClass: "cat-miss", iconSrc: `${REVIEW_ICON_BASE}/miss.png` },
    { key: "blunder", labelKey: "catBlunder", symbol: "??", cssClass: "cat-blunder", iconSrc: `${REVIEW_ICON_BASE}/blunder.png` }
];

export const MOVE_EVALUATION_COLORS = {
    brilliant: "rgba(31, 183, 199, 0.55)",
    great: "rgba(38, 92, 184, 0.58)",
    best: "rgba(91, 190, 79, 0.52)",
    excellent: "rgba(91, 190, 79, 0.52)",
    good: "rgba(91, 190, 79, 0.52)",
    book: "rgba(166, 133, 91, 0.52)",
    inaccuracy: "rgba(244, 185, 47, 0.55)",
    mistake: "rgba(241, 143, 53, 0.58)",
    miss: "rgba(235, 84, 61, 0.58)",
    blunder: "rgba(226, 62, 62, 0.62)"
};

function createEmptyCounts() {
    const counts = {};
    for (const c of REVIEW_CATEGORIES) counts[c.key] = 0;
    return counts;
}

export function createEmptyReviewSummary() {
    return {
        status: "idle",
        analyzedCount: 0,
        totalMoves: 0,
        initialWhiteEval: 0,
        moves: [],
        whiteCounts: createEmptyCounts(),
        blackCounts: createEmptyCounts(),
        whiteRating: null,
        blackRating: null,
        whiteOpening: null,
        blackOpening: null,
        whiteMid: null,
        blackMid: null
    };
}

function isSquareAttackedByColor(boardInstance, square, attackerColor) {
    const enemyMoves = boardInstance.moves({ verbose: true });
    return enemyMoves.some((m) => m.color === attackerColor && m.to === square);
}

function isSoundSacrifice({ gameAfterMove, moveObj, beforeForMover, afterForMover, lossCp }) {
    if (!moveObj || moveObj.piece === "k" || moveObj.piece === "p") return false;
    const movedPieceVal = PIECE_VALUES[moveObj.piece] || 0;
    const capturedVal = moveObj.captured ? (PIECE_VALUES[moveObj.captured] || 0) : 0;

    const opponentColor = moveObj.color === "w" ? "b" : "w";
    const isTargetAttacked = isSquareAttackedByColor(gameAfterMove, moveObj.to, opponentColor);
    const sacrificesMaterial = movedPieceVal > capturedVal && isTargetAttacked;

    const positionStaysHealthy = lossCp <= 15 && afterForMover >= beforeForMover - 15 && afterForMover >= -75;

    return sacrificesMaterial && positionStaysHealthy;
}

function classifyMoveLoss({ lossCp, moveIndex, moveObj, wasBest, gameAfterMove, beforeForMover, afterForMover }) {
    if (gameAfterMove.in_checkmate()) {
        const isForcedMate =
            beforeForMover >= 1500
            || afterForMover >= 1500
            || (wasBest && lossCp <= 12);
        return isForcedMate ? "best" : "brilliant";
    }

    if (isSoundSacrifice({ gameAfterMove, moveObj, beforeForMover, afterForMover, lossCp })) {
        return "brilliant";
    }
    if (moveIndex < 8 && !moveObj.captured) {
        return "book";
    }
    if (wasBest && (moveObj.captured || moveObj.san.includes("+")) && lossCp <= 12) {
        return "great";
    }
    if (lossCp <= 12 || wasBest) {
        return "best";
    }
    if (lossCp <= 35) {
        return "excellent";
    }
    if (lossCp <= 75) {
        return "good";
    }
    if (lossCp <= 135) {
        return "inaccuracy";
    }
    if (lossCp <= 240) {
        return "mistake";
    }
    if (lossCp <= 360) {
        return "miss";
    }
    return "blunder";
}

function computeRatingFromCounts(counts, totalSideMoves) {
    if (totalSideMoves === 0) return null;
    const score =
        counts.brilliant * 150 +
        counts.great * 95 +
        counts.best * 80 +
        counts.excellent * 65 +
        counts.good * 50 +
        counts.book * 55 -
        counts.inaccuracy * 45 -
        counts.mistake * 95 -
        counts.miss * 120 -
        counts.blunder * 180;

    const avg = score / totalSideMoves;
    const rawRating = Math.round(1450 + avg * 8.5);
    return Math.max(400, Math.min(3100, rawRating));
}

function pickPhaseBadge(moveAnalyses, color, startIdx, endIdx) {
    const slice = moveAnalyses.filter(
        (m) => m.color === color && m.index >= startIdx && m.index < endIdx
    );
    if (!slice.length) return null;

    const priorityOrder = [
        "brilliant", "great", "best", "excellent", "good",
        "book", "inaccuracy", "mistake", "miss", "blunder"
    ];
    for (const p of priorityOrder) {
        if (slice.some((m) => m.category === p)) {
            return REVIEW_CATEGORIES.find((c) => c.key === p) || null;
        }
    }
    return null;
}

export function evaluateFenWithStockfish(stockfish, fen, movetime = 160) {
    return new Promise((resolve) => {
        if (!stockfish) {
            resolve(0);
            return;
        }

        let terminalGame;
        try {
            terminalGame = new Chess(fen);
        } catch (_) {
            resolve(0);
            return;
        }
        if (terminalGame.game_over()) {
            if (terminalGame.in_checkmate()) {
                const winner = terminalGame.turn() === "w" ? "b" : "w";
                resolve(winner === "w" ? 1500 : -1500);
            } else {
                resolve(0);
            }
            return;
        }

        let latestWhiteCp = 0;
        let timeoutId = null;
        const turnMultiplier = fen.split(" ")[1] === "w" ? 1 : -1;

        const onMessage = (event) => {
            const line = String(event.data || "");
            if (line.includes("score mate")) {
                const mateMatch = line.match(/score mate (-?\d+)/);
                if (mateMatch) {
                    const mateVal = parseInt(mateMatch[1], 10) * turnMultiplier;
                    latestWhiteCp = mateVal > 0 ? 1500 : -1500;
                }
            } else if (line.includes("score cp")) {
                const cpMatch = line.match(/score cp (-?\d+)/);
                if (cpMatch) {
                    latestWhiteCp = parseInt(cpMatch[1], 10) * turnMultiplier;
                }
            } else if (line.startsWith("bestmove")) {
                if (timeoutId) window.clearTimeout(timeoutId);
                stockfish.removeEventListener("message", onMessage);
                resolve(latestWhiteCp);
            }
        };

        stockfish.addEventListener("message", onMessage);
        stockfish.postMessage("stop");
        stockfish.postMessage(`position fen ${fen}`);
        stockfish.postMessage(`go movetime ${movetime}`);
        timeoutId = window.setTimeout(() => {
            stockfish.removeEventListener("message", onMessage);
            resolve(latestWhiteCp);
        }, movetime + 1000);
    });
}

export async function analyzeFullGameWithStockfish({ stockfish, verboseHistory, onProgress, onBrilliant }) {
    const summary = createEmptyReviewSummary();
    summary.totalMoves = verboseHistory.length;
    if (!verboseHistory.length) {
        summary.status = "done";
        return summary;
    }

    summary.status = "analyzing";
    if (onProgress) onProgress(summary);

    const replayGame = new Chess();
    let prevWhiteEval = await evaluateFenWithStockfish(stockfish, replayGame.fen(), 140);
    summary.initialWhiteEval = prevWhiteEval;

    for (let i = 0; i < verboseHistory.length; i++) {
        const moveObj = verboseHistory[i];
        const moverColor = moveObj.color;
        const applied = replayGame.move(moveObj);
        if (!applied) break;

        const nextWhiteEval = await evaluateFenWithStockfish(stockfish, replayGame.fen(), 150);

        const beforeForMover = moverColor === "w" ? prevWhiteEval : -prevWhiteEval;
        const afterForMover = moverColor === "w" ? nextWhiteEval : -nextWhiteEval;
        const lossCp = Math.max(0, beforeForMover - afterForMover);
        const wasBest = afterForMover >= beforeForMover - 6;

        const categoryKey = classifyMoveLoss({
            lossCp,
            moveIndex: i,
            moveObj: applied,
            wasBest,
            gameAfterMove: replayGame,
            beforeForMover,
            afterForMover
        });
        const catMeta = REVIEW_CATEGORIES.find((c) => c.key === categoryKey) || REVIEW_CATEGORIES[4];

        summary.moves.push({
            index: i,
            color: moverColor,
            san: applied.san,
            category: catMeta.key,
            symbol: catMeta.symbol,
            cssClass: catMeta.cssClass,
            iconSrc: catMeta.iconSrc,
            whiteEvalAfter: nextWhiteEval
        });

        if (catMeta.key === "brilliant" && onBrilliant) {
            onBrilliant();
        }

        if (moverColor === "w") {
            summary.whiteCounts[catMeta.key]++;
        } else {
            summary.blackCounts[catMeta.key]++;
        }

        prevWhiteEval = nextWhiteEval;
        summary.analyzedCount = i + 1;
        if (onProgress) onProgress(summary);
    }

    const whiteTotal = summary.moves.filter((m) => m.color === "w").length;
    const blackTotal = summary.moves.filter((m) => m.color === "b").length;

    summary.whiteRating = computeRatingFromCounts(summary.whiteCounts, whiteTotal);
    summary.blackRating = computeRatingFromCounts(summary.blackCounts, blackTotal);

    summary.whiteOpening = pickPhaseBadge(summary.moves, "w", 0, 16);
    summary.blackOpening = pickPhaseBadge(summary.moves, "b", 0, 16);
    summary.whiteMid = pickPhaseBadge(summary.moves, "w", 16, 40);
    summary.blackMid = pickPhaseBadge(summary.moves, "b", 16, 40);
    summary.status = "done";

    return summary;
}

export function applyWhiteCpToEvalBar(whiteCp) {
    const evalFill = document.getElementById("eval-fill");
    const scoreTop = document.getElementById("eval-score-top");
    const scoreBottom = document.getElementById("eval-score-bottom");
    if (!evalFill || !scoreTop || !scoreBottom) return;

    const pawns = (Math.abs(whiteCp) / 100).toFixed(1);
    const winChance = 50 + 50 * (2 / (1 + Math.exp(-0.004 * whiteCp)) - 1);
    const clampedHeight = Math.max(5, Math.min(95, winChance));
    evalFill.style.height = `${clampedHeight}%`;

    if (whiteCp >= 0) {
        scoreBottom.textContent = pawns;
        scoreTop.textContent = "";
    } else {
        scoreTop.textContent = pawns;
        scoreBottom.textContent = "";
    }
}

export function saveReviewSessionPayload(payload) {
    try {
        sessionStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
        console.error("Không thể lưu dữ liệu Game Review vào sessionStorage:", err);
    }
}

export function loadReviewSessionPayload() {
    try {
        const raw = sessionStorage.getItem(REVIEW_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (err) {
        console.error("Không thể đọc dữ liệu Game Review từ sessionStorage:", err);
        return null;
    }
}

export function renderGameReviewUI(summary, canStartReview) {
    const listEl = document.getElementById("review-categories-list");
    const statusEl = document.getElementById("review-status-text");
    const startBtn = document.getElementById("btn-start-review");
    const wRatingEl = document.getElementById("review-rating-white");
    const bRatingEl = document.getElementById("review-rating-black");

    if (listEl) {
        listEl.innerHTML = REVIEW_CATEGORIES.map((cat) => {
            const wVal = summary.whiteCounts[cat.key] ?? 0;
            const bVal = summary.blackCounts[cat.key] ?? 0;
            return `
                <div class="review-row">
                    <span class="review-label">${t(cat.labelKey)}</span>
                    <span class="review-count white-col">${wVal}</span>
                    <img src="${cat.iconSrc}" alt="${cat.key}" class="review-icon-img" onerror="this.outerHTML='<span class=\\'review-icon-fallback ${cat.cssClass}\\'>${cat.symbol}</span>'">
                    <span class="review-count black-col">${bVal}</span>
                </div>
            `;
        }).join("");
    }

    if (wRatingEl) wRatingEl.textContent = summary.whiteRating ?? "-";
    if (bRatingEl) bRatingEl.textContent = summary.blackRating ?? "-";

    const setPhaseSlot = (id, badgeMeta) => {
        const currentEl = document.getElementById(id);
        if (!currentEl) return;
        if (!badgeMeta) {
            const span = document.createElement("span");
            span.id = id;
            span.className = "review-icon-fallback";
            span.textContent = "-";
            span.style.background = "#383531";
            span.style.color = "#bababa";
            currentEl.replaceWith(span);
            return;
        }
        const img = document.createElement("img");
        img.id = id;
        img.src = badgeMeta.iconSrc;
        img.alt = badgeMeta.key;
        img.className = "review-icon-img";
        img.onerror = () => {
            const fallback = document.createElement("span");
            fallback.id = id;
            fallback.className = `review-icon-fallback ${badgeMeta.cssClass}`;
            fallback.textContent = badgeMeta.symbol;
            img.replaceWith(fallback);
        };
        currentEl.replaceWith(img);
    };

    setPhaseSlot("review-opening-white", summary.whiteOpening);
    setPhaseSlot("review-opening-black", summary.blackOpening);
    setPhaseSlot("review-mid-white", summary.whiteMid);
    setPhaseSlot("review-mid-black", summary.blackMid);

    if (statusEl) {
        if (summary.status === "analyzing") {
            statusEl.textContent = t("analyzingMoves")(summary.analyzedCount, summary.totalMoves);
        } else if (summary.status === "done" && summary.totalMoves > 0) {
            statusEl.textContent = t("reviewReady")(summary.totalMoves);
        } else {
            statusEl.textContent = t("reviewWaitingEnd");
        }
    }

    if (startBtn) {
        startBtn.disabled = !canStartReview || summary.status === "analyzing";
    }
}