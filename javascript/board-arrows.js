const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const activeControllersByBoard = new WeakMap();

function getSquareFromPointer(boardEl, clientX, clientY) {
    const rect = boardEl.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        return null;
    }

    const colIdx = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const rowIdx = Math.floor(((clientY - rect.top) / rect.height) * 8);

    if (colIdx < 0 || colIdx > 7 || rowIdx < 0 || rowIdx > 7) return null;

    const file = FILES[colIdx];
    const rank = 8 - rowIdx;
    return `${file}${rank}`;
}

function getSquareCenterPercent(square) {
    const fileIdx = FILES.indexOf(square[0]);
    const rankNum = parseInt(square[1], 10);
    const rowIdx = 8 - rankNum;

    const xPct = (fileIdx + 0.5) * 12.5;
    const yPct = (rowIdx + 0.5) * 12.5;
    return { xPct, yPct };
}

export function attachRightClickArrows(boardSelector) {
    const boardEl = document.querySelector(boardSelector);
    if (!boardEl) return null;

    const prevController = activeControllersByBoard.get(boardEl);
    if (prevController) {
        prevController.destroy();
    }

    boardEl.style.position = "relative";

    const svgNs = "http://www.w3.org/2000/svg";
    const svgEl = document.createElementNS(svgNs, "svg");
    svgEl.setAttribute("viewBox", "0 0 100 100");
    svgEl.style.position = "absolute";
    svgEl.style.inset = "0";
    svgEl.style.width = "100%";
    svgEl.style.height = "100%";
    svgEl.style.pointerEvents = "none";
    svgEl.style.zIndex = "20";

    const defsEl = document.createElementNS(svgNs, "defs");
    const markerEl = document.createElementNS(svgNs, "marker");
    markerEl.setAttribute("id", `arrow-head-${boardSelector.replace(/[^a-zA-Z0-9]/g, "")}`);
    markerEl.setAttribute("markerWidth", "4.2");
    markerEl.setAttribute("markerHeight", "4.2");
    markerEl.setAttribute("refX", "2.3");
    markerEl.setAttribute("refY", "2.1");
    markerEl.setAttribute("orient", "auto");

    const polygonEl = document.createElementNS(svgNs, "polygon");
    polygonEl.setAttribute("points", "0 0, 4.2 2.1, 0 4.2");
    polygonEl.setAttribute("fill", "rgba(249, 115, 22, 0.92)");

    markerEl.appendChild(polygonEl);
    defsEl.appendChild(markerEl);
    svgEl.appendChild(defsEl);

    const arrowsGroup = document.createElementNS(svgNs, "g");
    const previewGroup = document.createElementNS(svgNs, "g");
    svgEl.appendChild(arrowsGroup);
    svgEl.appendChild(previewGroup);
    boardEl.appendChild(svgEl);

    const markerId = markerEl.getAttribute("id");
    let arrows = []; // [{ from, to }]
    const highlightedSquares = new Set();
    let dragStartSquare = null;
    let dragCurrentSquare = null;
    let isRightDragging = false;

    function createArrowLine(fromSq, toSq, isPreview = false) {
        const p1 = getSquareCenterPercent(fromSq);
        const p2 = getSquareCenterPercent(toSq);

        const dx = p2.xPct - p1.xPct;
        const dy = p2.yPct - p1.yPct;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) return null;

        const ux = dx / len;
        const uy = dy / len;
        const startX = p1.xPct + ux * 2.4;
        const startY = p1.yPct + uy * 2.4;
        const endX = p2.xPct - ux * 4.2;
        const endY = p2.yPct - uy * 4.2;

        const line = document.createElementNS(svgNs, "line");
        line.setAttribute("x1", startX.toFixed(2));
        line.setAttribute("y1", startY.toFixed(2));
        line.setAttribute("x2", endX.toFixed(2));
        line.setAttribute("y2", endY.toFixed(2));
        line.setAttribute("stroke", isPreview ? "rgba(249, 115, 22, 0.65)" : "rgba(249, 115, 22, 0.92)");
        line.setAttribute("stroke-width", "1.55");
        line.setAttribute("stroke-linecap", "round");
        line.setAttribute("marker-end", `url(#${markerId})`);
        return line;
    }

    function renderArrows() {
        arrowsGroup.innerHTML = "";
        previewGroup.innerHTML = "";

        for (const a of arrows) {
            const line = createArrowLine(a.from, a.to, false);
            if (line) arrowsGroup.appendChild(line);
        }

        if (isRightDragging && dragStartSquare && dragCurrentSquare && dragStartSquare !== dragCurrentSquare) {
            const previewLine = createArrowLine(dragStartSquare, dragCurrentSquare, true);
            if (previewLine) previewGroup.appendChild(previewLine);
        }
    }

    function renderHighlightedSquares() {
        boardEl.querySelectorAll(".square-55d63.right-click-highlight").forEach((sqEl) => {
            sqEl.classList.remove("right-click-highlight");
        });

        for (const sq of highlightedSquares) {
            const sqEl = boardEl.querySelector(`.square-${sq}`);
            if (sqEl) sqEl.classList.add("right-click-highlight");
        }
    }

    function clearAllAnnotations() {
        arrows = [];
        highlightedSquares.clear();
        renderArrows();
        renderHighlightedSquares();
    }

    const handleContextMenu = (e) => {
        e.preventDefault();
    };

    // Capture phase ensures chessboard.js never starts dragging a piece on right-click
    const handleBoardMouseDown = (e) => {
        if (e.button === 2) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            const sq = getSquareFromPointer(boardEl, e.clientX, e.clientY);
            if (!sq) return;
            isRightDragging = true;
            dragStartSquare = sq;
            dragCurrentSquare = sq;
            renderArrows();
        } else if (e.button === 0 && (arrows.length > 0 || highlightedSquares.size > 0)) {
            clearAllAnnotations();
        }
    };

    boardEl.addEventListener("contextmenu", handleContextMenu);
    boardEl.addEventListener("mousedown", handleBoardMouseDown, true);

    const handleWindowMouseMove = (e) => {
        if (!isRightDragging) return;
        const sq = getSquareFromPointer(boardEl, e.clientX, e.clientY);
        if (sq) {
            dragCurrentSquare = sq;
            renderArrows();
        }
    };

    const handleWindowMouseUp = (e) => {
        if (e.button !== 2 || !isRightDragging) return;
        const pointerSq = getSquareFromPointer(boardEl, e.clientX, e.clientY);
        const endSq = pointerSq || dragCurrentSquare;

        if (dragStartSquare && endSq) {
            if (dragStartSquare !== endSq) {
                const existingIdx = arrows.findIndex((item) => item.from === dragStartSquare && item.to === endSq);
                if (existingIdx >= 0) {
                    arrows.splice(existingIdx, 1);
                } else {
                    arrows.push({ from: dragStartSquare, to: endSq });
                }
            } else if (pointerSq === dragStartSquare) {
                if (highlightedSquares.has(dragStartSquare)) {
                    highlightedSquares.delete(dragStartSquare);
                } else {
                    highlightedSquares.add(dragStartSquare);
                }
                renderHighlightedSquares();
            }
        }

        isRightDragging = false;
        dragStartSquare = null;
        dragCurrentSquare = null;
        renderArrows();
    };

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);

    const controller = {
        clearArrows() {
            isRightDragging = false;
            dragStartSquare = null;
            dragCurrentSquare = null;
            clearAllAnnotations();
        },
        refreshAnnotations() {
            renderArrows();
            renderHighlightedSquares();
        },
        destroy() {
            boardEl.removeEventListener("contextmenu", handleContextMenu);
            boardEl.removeEventListener("mousedown", handleBoardMouseDown, true);
            window.removeEventListener("mousemove", handleWindowMouseMove);
            window.removeEventListener("mouseup", handleWindowMouseUp);
            isRightDragging = false;
            dragStartSquare = null;
            dragCurrentSquare = null;
            clearAllAnnotations();
            svgEl.remove();
            if (activeControllersByBoard.get(boardEl) === controller) {
                activeControllersByBoard.delete(boardEl);
            }
        }
    };

    activeControllersByBoard.set(boardEl, controller);
    return controller;
}