import {
    auth,
    db,
    onAuthStateChanged,
    doc,
    updateDoc,
    arrayUnion,
    increment
} from "./firebase-config.js";

let board = null;
const game = new Chess();
let stockfish = null;
let isBotThinking = false;
let isGameFinished = false;
let isVariantOver = false;
let variantWinnerText = "";
let whiteChecks = 0;
let blackChecks = 0;
let currentUser = null;
let matchSaved = false;

onAuthStateChanged(auth, (user) => {
    currentUser = user;
    const nameEl = document.getElementById("current-player-name");
    const syncEl = document.getElementById("auth-sync-status");
    if (user) {
        const displayName = user.displayName || user.email.split("@")[0];
        nameEl.innerHTML = `${displayName} <span class="badge user">Trắng</span>`;
        syncEl.textContent = "Đã kết nối Firestore (tự lưu kết quả)";
    } else {
        nameEl.innerHTML = `Khách <span class="badge user">Trắng</span>`;
        syncEl.textContent = "Chưa đăng nhập (không lưu Firestore)";
    }
});

function setEvalBarVisible(show) {
    const wrapper = document.getElementById("eval-wrapper");
    const hint = document.getElementById("eval-hint");
    if (show) {
        wrapper.classList.remove("hidden");
        hint.textContent = "📊 Trận đấu đã kết thúc — đang hiển thị Eval Bar.";
    } else {
        wrapper.classList.add("hidden");
        hint.textContent = "🔒 Eval Bar ẩn khi đang đấu — sẽ mở khi trận đấu kết thúc.";
    }
}

async function initStockfish() {
    const response = await fetch("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js");
    const scriptText = await response.text();
    const blob = new Blob([scriptText], { type: "application/javascript" });
    stockfish = new Worker(URL.createObjectURL(blob));

    stockfish.onmessage = function (event) {
        const line = event.data;

        if (line.includes("score cp") || line.includes("score mate")) {
            updateEvalBar(line);
        }

        if (line.startsWith("bestmove") && game.turn() === "b") {
            const bestMove = line.split(" ")[1];
            if (bestMove && bestMove !== "(none)") {
                const from = bestMove.substring(0, 2);
                const to = bestMove.substring(2, 4);
                const promotion = bestMove.length > 4 ? bestMove[4] : "q";

                const move = game.move({ from, to, promotion });
                board.position(game.fen());
                highlightLastMove(move.from, move.to);
                isBotThinking = false;
                document.getElementById("bot-status").textContent = "Đang chờ...";

                checkVariantWinConditions();
                updateUI();
                evaluateGameEnd();
            }
        }
    };

    stockfish.postMessage("uci");
}

function updateEvalBar(line) {
    const evalFill = document.getElementById("eval-fill");
    const scoreTop = document.getElementById("eval-score-top");
    const scoreBottom = document.getElementById("eval-score-bottom");
    const turnMultiplier = game.turn() === "w" ? 1 : -1;

    if (line.includes("score mate")) {
        const mateMatch = line.match(/score mate (-?\d+)/);
        if (mateMatch) {
            const mateIn = parseInt(mateMatch[1], 10) * turnMultiplier;
            const text = `M${Math.abs(mateIn)}`;
            if (mateIn > 0) {
                evalFill.style.height = "100%";
                scoreBottom.textContent = text;
                scoreTop.textContent = "";
            } else {
                evalFill.style.height = "0%";
                scoreTop.textContent = text;
                scoreBottom.textContent = "";
            }
        }
    } else if (line.includes("score cp")) {
        const cpMatch = line.match(/score cp (-?\d+)/);
        if (cpMatch) {
            const cp = parseInt(cpMatch[1], 10) * turnMultiplier;
            const pawns = (Math.abs(cp) / 100).toFixed(1);
            const winChance = 50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1);
            const clampedHeight = Math.max(5, Math.min(95, winChance));
            evalFill.style.height = `${clampedHeight}%`;

            if (cp >= 0) {
                scoreBottom.textContent = pawns;
                scoreTop.textContent = "";
            } else {
                scoreTop.textContent = pawns;
                scoreBottom.textContent = "";
            }
        }
    }
}

function evaluatePositionOnEnd() {
    if (!stockfish) return;
    stockfish.postMessage("stop");
    stockfish.postMessage(`position fen ${game.fen()}`);
    stockfish.postMessage("go depth 14");
}

function highlightLastMove(from, to) {
    $("#myBoard .square-55d63").removeClass("highlight-square");
    $(`#myBoard .square-${from}`).addClass("highlight-square");
    $(`#myBoard .square-${to}`).addClass("highlight-square");
}

function makeBotMove() {
    if (!stockfish || game.game_over() || isVariantOver || isGameFinished) return;
    isBotThinking = true;
    document.getElementById("bot-status").textContent = "Đang suy nghĩ...";
    const skillLevel = document.getElementById("bot-level").value;

    stockfish.postMessage("stop");
    stockfish.postMessage(`setoption name Skill Level value ${skillLevel}`);
    stockfish.postMessage(`position fen ${game.fen()}`);
    stockfish.postMessage("go movetime 700");
}

function checkVariantWinConditions() {
    const mode = document.getElementById("game-mode").value;
    if (isVariantOver) return;

    if (mode === "koth") {
        const centerSquares = ["d4", "d5", "e4", "e5"];
        const boardState = game.board();
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = boardState[r][c];
                if (piece && piece.type === "k" && centerSquares.includes(piece.square)) {
                    isVariantOver = true;
                    variantWinnerText = piece.color === "w"
                        ? "🏆 Trắng thắng (Vua lên đỉnh trung tâm)!"
                        : "🏆 Đen thắng (Vua lên đỉnh trung tâm)!";
                    return;
                }
            }
        }
    }

    if (mode === "threecheck" && game.in_check()) {
        if (game.turn() === "b") whiteChecks++;
        else blackChecks++;

        if (whiteChecks >= 3) {
            isVariantOver = true;
            variantWinnerText = "⚡ Trắng thắng (Chiếu đủ 3 lần)!";
        } else if (blackChecks >= 3) {
            isVariantOver = true;
            variantWinnerText = "⚡ Đen thắng (Chiếu đủ 3 lần)!";
        }
    }
}

async function saveMatchToFirestore(outcomeType, resultText) {
    if (!currentUser || matchSaved) return;
    matchSaved = true;

    const modeSelect = document.getElementById("game-mode");
    const modeLabel = modeSelect.options[modeSelect.selectedIndex].text;
    const botLevel = document.getElementById("bot-level").value;
    const movesCount = game.history().length;

    const resultClass = outcomeType === "win" ? "win" : (outcomeType === "loss" ? "loss" : "draw");
    const userRef = doc(db, "users", currentUser.uid);

    await updateDoc(userRef, {
        gamesPlayed: increment(1),
        gamesWon: increment(outcomeType === "win" ? 1 : 0),
        matches: arrayUnion({
            modeLabel,
            botLevel,
            movesCount,
            resultText,
            resultClass,
            playedAt: Date.now()
        })
    });
}

function evaluateGameEnd() {
    const ended = isVariantOver || game.game_over();
    if (!ended || isGameFinished) return;

    isGameFinished = true;
    setEvalBarVisible(true);
    evaluatePositionOnEnd();

    let outcomeType = "draw";
    let resultText = "Hòa";

    if (isVariantOver) {
        if (variantWinnerText.includes("Trắng thắng")) {
            outcomeType = "win";
            resultText = "Thắng";
        } else {
            outcomeType = "loss";
            resultText = "Thua";
        }
    } else if (game.in_checkmate()) {
        if (game.turn() === "b") {
            outcomeType = "win";
            resultText = "Thắng";
        } else {
            outcomeType = "loss";
            resultText = "Thua";
        }
    }

    saveMatchToFirestore(outcomeType, resultText);
}

function onDragStart(source, piece) {
    if (game.game_over() || isBotThinking || isVariantOver || isGameFinished) return false;
    if (piece.search(/^b/) !== -1) return false;
}

function onDrop(source, target) {
    const move = game.move({
        from: source,
        to: target,
        promotion: "q"
    });

    if (move === null) return "snapback";

    highlightLastMove(move.from, move.to);
    checkVariantWinConditions();
    updateUI();
    evaluateGameEnd();

    if (!game.game_over() && !isVariantOver && !isGameFinished) {
        window.setTimeout(makeBotMove, 250);
    }
}

function onSnapEnd() {
    board.position(game.fen());
}

function updateUI() {
    const statusEl = document.getElementById("status");
    const mode = document.getElementById("game-mode").value;
    const moveColor = game.turn() === "w" ? "Trắng" : "Đen (Bot)";

    if (isVariantOver) {
        statusEl.textContent = variantWinnerText;
    } else if (game.in_checkmate()) {
        statusEl.textContent = `🏆 Chiếu hết! ${game.turn() === "w" ? "Đen" : "Trắng"} thắng.`;
    } else if (game.in_draw()) {
        statusEl.textContent = "🤝 Ván đấu hòa!";
    } else {
        const extra = mode === "threecheck" ? ` | Chiếu: Trắng (${whiteChecks}/3) - Đen (${blackChecks}/3)` : "";
        statusEl.textContent = `Lượt của ${moveColor}${game.in_check() ? " (Bị chiếu!)" : ""}${extra}`;
    }

    const history = game.history();
    const historyContainer = document.getElementById("move-history");
    historyContainer.innerHTML = "";

    for (let i = 0; i < history.length; i += 2) {
        const row = document.createElement("div");
        row.className = "move-row";
        row.innerHTML = `
            <span class="move-num">${Math.floor(i / 2) + 1}.</span>
            <span class="move-cell">${history[i] || ""}</span>
            <span class="move-cell">${history[i + 1] || ""}</span>
        `;
        historyContainer.appendChild(row);
    }
    historyContainer.scrollTop = historyContainer.scrollHeight;
}

const config = {
    draggable: true,
    position: "start",
    pieceTheme: "https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png",
    onDragStart,
    onDrop,
    onSnapEnd
};

board = Chessboard("myBoard", config);
setEvalBarVisible(false);
updateUI();
initStockfish();

function resetGame() {
    game.reset();
    board.start();
    isBotThinking = false;
    isGameFinished = false;
    isVariantOver = false;
    variantWinnerText = "";
    whiteChecks = 0;
    blackChecks = 0;
    matchSaved = false;
    setEvalBarVisible(false);
    $("#myBoard .square-55d63").removeClass("highlight-square");
    updateUI();
}

document.getElementById("btn-reset").addEventListener("click", resetGame);
document.getElementById("game-mode").addEventListener("change", resetGame);
document.getElementById("bot-level").addEventListener("change", (e) => {
    document.getElementById("bot-badge").textContent = `Lvl ${e.target.value}`;
});

document.getElementById("btn-undo").addEventListener("click", () => {
    if (isBotThinking || isGameFinished) return;
    game.undo();
    game.undo();
    board.position(game.fen());
    $("#myBoard .square-55d63").removeClass("highlight-square");
    updateUI();
});