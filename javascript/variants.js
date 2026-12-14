const HILL_SQUARES = ["d4", "e4", "d5", "e5"];

export function findKingSquare(game, color) {
    const board = game.board();
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = board[r][c];
            if (cell && cell.type === "k" && cell.color === color) {
                return `${files[c]}${8 - r}`;
            }
        }
    }
    return null;
}

export function evaluateVariantState({ mode, game, whiteChecks, blackChecks }) {
    let nextWhiteChecks = whiteChecks;
    let nextBlackChecks = blackChecks;
    let isVariantOver = false;
    let variantWinner = null;

    if (mode === "koth") {
        const wKingSq = findKingSquare(game, "w");
        const bKingSq = findKingSquare(game, "b");

        if (wKingSq && HILL_SQUARES.includes(wKingSq)) {
            isVariantOver = true;
            variantWinner = "w";
        } else if (bKingSq && HILL_SQUARES.includes(bKingSq)) {
            isVariantOver = true;
            variantWinner = "b";
        }
    } else if (mode === "threecheck") {
        // Nếu vừa đi xong một nước và bên sắp đi đang bị chiếu -> bên vừa đi đã chiếu được 1 lần
        if (game.in_check()) {
            if (game.turn() === "b") {
                // Trắng vừa chiếu Đen
                nextWhiteChecks += 1;
                if (nextWhiteChecks >= 3) {
                    isVariantOver = true;
                    variantWinner = "w";
                }
            } else {
                // Đen vừa chiếu Trắng
                nextBlackChecks += 1;
                if (nextBlackChecks >= 3) {
                    isVariantOver = true;
                    variantWinner = "b";
                }
            }
        }
    }

    return {
        whiteChecks: nextWhiteChecks,
        blackChecks: nextBlackChecks,
        isVariantOver,
        variantWinner
    };
}

export function setEvalBarVisible(visible, animate = false) {
    const wrapper = document.getElementById("eval-wrapper");
    const hint = document.getElementById("eval-hint");
    if (!wrapper) return;
    if (visible) {
        wrapper.classList.remove("hidden");
        if (animate) wrapper.classList.add("reveal");
        if (hint) hint.classList.add("hidden");
    } else {
        wrapper.classList.add("hidden");
        wrapper.classList.remove("reveal");
        if (hint) hint.classList.remove("hidden");
    }
}

export function updateEvalBarUI(line, currentTurn) {
    const fill = document.getElementById("eval-fill");
    const topScore = document.getElementById("eval-score-top");
    const bottomScore = document.getElementById("eval-score-bottom");
    if (!fill || !topScore || !bottomScore) return;

    let whiteAdvantageCp = 0;
    let displayText = "0.0";

    const mateMatch = line.match(/score mate (-?\d+)/);
    const cpMatch = line.match(/score cp (-?\d+)/);

    if (mateMatch) {
        let mateIn = parseInt(mateMatch[1], 10);
        if (currentTurn === "b") mateIn = -mateIn;
        whiteAdvantageCp = mateIn > 0 ? 2000 : -2000;
        displayText = `M${Math.abs(mateIn)}`;
    } else if (cpMatch) {
        let cp = parseInt(cpMatch[1], 10);
        if (currentTurn === "b") cp = -cp;
        whiteAdvantageCp = cp;
        displayText = (Math.abs(cp) / 100).toFixed(1);
    }

    const clamped = Math.max(-1000, Math.min(1000, whiteAdvantageCp));
    const whitePercent = 50 + (clamped / 1000) * 45;
    fill.style.height = `${whitePercent}%`;

    if (whiteAdvantageCp >= 0) {
        bottomScore.textContent = displayText;
        topScore.textContent = "";
    } else {
        topScore.textContent = displayText;
        bottomScore.textContent = "";
    }
}