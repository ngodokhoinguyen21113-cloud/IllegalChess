const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const KNIGHT_OFFSETS = [
    [1, 2], [2, 1], [-1, 2], [-2, 1],
    [1, -2], [2, -1], [-1, -2], [-2, -1]
];

// Double Knight: nhảy 1 bước chữ L (±1, ±2) và 2 bước chữ L (±2, ±4) giống sơ đồ ô đỏ
const DOUBLE_KNIGHT_OFFSETS = [
    ...KNIGHT_OFFSETS,
    [2, 4], [4, 2], [-2, 4], [-4, 2],
    [2, -4], [4, -2], [-2, -4], [-4, -2]
];

const KNIGHTMARE_WHITE_FILENAMES = {
    wQ: "white-amazon.png",
    wN: "white-double-knight.png",
    wR: "white-knight-rook.png",
    wB: "white-knight-bishop.png",
    wK: "white-knight-king.png"
};

export function createVariantAwarePieceTheme(getPieceThemeNameFn) {
    return function (piece) {
        const themeName = typeof getPieceThemeNameFn === "function" ? getPieceThemeNameFn() : "classic";
        const modeSelect = document.getElementById("game-mode");
        const mode = modeSelect ? modeSelect.value : "standard";

        if (mode === "knightmare" && KNIGHTMARE_WHITE_FILENAMES[piece]) {
            return `img/chess-pieces/${themeName}/${KNIGHTMARE_WHITE_FILENAMES[piece]}`;
        }

        return `img/chess-pieces/${themeName}/${piece.toLowerCase()}.png`;
    };
}

function squareToCoords(sq) {
    const fileIdx = FILES.indexOf(sq[0]);
    const rankNum = parseInt(sq[1], 10);
    return { col: fileIdx, row: 8 - rankNum };
}

function coordsToSquare(col, row) {
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return `${FILES[col]}${8 - row}`;
}

function getJumpMovesFromSquare(game, fromSq, pieceObj, offsets) {
    const { col, row } = squareToCoords(fromSq);
    const results = [];

    for (const [dc, dr] of offsets) {
        const toSq = coordsToSquare(col + dc, row + dr);
        if (!toSq) continue;

        const targetPiece = game.get(toSq);
        if (targetPiece && targetPiece.color === pieceObj.color) continue;

        results.push({
            from: fromSq,
            to: toSq,
            piece: pieceObj.type,
            color: pieceObj.color,
            captured: targetPiece ? targetPiece.type : undefined,
            flags: targetPiece ? "c" : "n",
            san: `${pieceObj.type.toUpperCase()}${targetPiece ? "x" : ""}${toSq}`,
            isCustomKnightmare: true
        });
    }

    return results;
}

export function getLegalMovesForMode(game, square, mode) {
    const standardMoves = game.moves({ square, verbose: true });
    if (mode !== "knightmare") {
        return standardMoves;
    }

    const pieceObj = game.get(square);
    if (!pieceObj || pieceObj.color !== "w") {
        return standardMoves;
    }

    let extraMoves = [];
    if (pieceObj.type === "n") {
        extraMoves = getJumpMovesFromSquare(game, square, pieceObj, DOUBLE_KNIGHT_OFFSETS);
    } else if (["q", "r", "b", "k"].includes(pieceObj.type)) {
        extraMoves = getJumpMovesFromSquare(game, square, pieceObj, KNIGHT_OFFSETS);
    }

    const mergedMap = new Map();
    for (const m of standardMoves) {
        mergedMap.set(m.to, m);
    }
    for (const m of extraMoves) {
        if (!mergedMap.has(m.to)) {
            mergedMap.set(m.to, m);
        }
    }

    return Array.from(mergedMap.values());
}

function wouldWhiteKingBeInCheck(fenAfterMove) {
    const parts = fenAfterMove.split(" ");
    parts[1] = "w";
    const testGame = new Chess(parts.join(" "));
    return testGame.in_check();
}

export function tryMoveForMode(game, { from, to, promotion = "q" }, mode) {
    const standardMove = game.move({ from, to, promotion });
    if (standardMove) {
        return standardMove;
    }

    if (mode !== "knightmare" || game.turn() !== "w") {
        return null;
    }

    const legalMoves = getLegalMovesForMode(game, from, mode);
    const chosen = legalMoves.find((m) => m.to === to && m.isCustomKnightmare);
    if (!chosen) {
        return null;
    }

    const prevFen = game.fen();
    const movingPiece = game.get(from);
    if (!movingPiece) return null;

    const sandbox = new Chess(prevFen);
    sandbox.remove(from);
    sandbox.put({ type: movingPiece.type, color: movingPiece.color }, to);

    const fenParts = sandbox.fen().split(" ");
    fenParts[1] = "b";

    if (movingPiece.type === "k") {
        fenParts[2] = fenParts[2].replace(/[KQ]/g, "") || "-";
    } else if (movingPiece.type === "r") {
        if (from === "h1") fenParts[2] = fenParts[2].replace("K", "") || "-";
        if (from === "a1") fenParts[2] = fenParts[2].replace("Q", "") || "-";
    }
    fenParts[3] = "-";

    while (fenParts.length < 6) {
        fenParts.push(fenParts.length === 4 ? "0" : "1");
    }

    const nextFen = fenParts.join(" ");

    const hasWhiteKingAfter = nextFen.split(" ")[0].includes("K");
    if (hasWhiteKingAfter && wouldWhiteKingBeInCheck(nextFen)) {
        return null;
    }

    const loaded = game.load(nextFen);
    if (!loaded) {
        game.load(prevFen);
        return null;
    }

    return {
        color: "w",
        from,
        to,
        flags: chosen.flags,
        piece: movingPiece.type,
        captured: chosen.captured,
        san: `${chosen.san}${chosen.captured === "k" ? "#" : ""}`,
        isCustomKnightmare: true
    };
}