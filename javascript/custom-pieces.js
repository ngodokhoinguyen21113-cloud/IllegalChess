function svgToDataUri(svgMarkup) {
    const encoded = encodeURIComponent(svgMarkup.trim())
        .replace(/'/g, "%27")
        .replace(/"/g, "%22");
    return `data:image/svg+xml;utf8,${encoded}`;
}

const VALID_PIECES = new Set([
    "wp", "wr", "wn", "wb", "wq", "wk",
    "bp", "br", "bn", "bb", "bq", "bk"
]);

const normalizedUrlCache = new Map();

function getTrimmedBounds(imageData, width, height) {
    const data = imageData.data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const alpha = data[(y * width + x) * 4 + 3];
            if (alpha > 8) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
            }
        }
    }

    if (maxX < minX || maxY < minY) {
        return { x: 0, y: 0, width, height };
    }

    return {
        x: minX,
        y: minY,
        width: maxX - minX + 1,
        height: maxY - minY + 1
    };
}

function normalizePieceOnCanvas(img, canvasSize = 256, fillRatio = 0.84) {
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = img.naturalWidth || img.width;
    srcCanvas.height = img.naturalHeight || img.height;
    const srcCtx = srcCanvas.getContext("2d");
    srcCtx.drawImage(img, 0, 0);

    const bounds = getTrimmedBounds(
        srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height),
        srcCanvas.width,
        srcCanvas.height
    );

    const outCanvas = document.createElement("canvas");
    outCanvas.width = canvasSize;
    outCanvas.height = canvasSize;
    const outCtx = outCanvas.getContext("2d");
    outCtx.clearRect(0, 0, canvasSize, canvasSize);

    const maxBox = canvasSize * fillRatio;
    const scale = Math.min(maxBox / bounds.width, maxBox / bounds.height);
    const drawW = bounds.width * scale;
    const drawH = bounds.height * scale;
    const offsetX = (canvasSize - drawW) / 2;
    const offsetY = (canvasSize - drawH) / 2;

    outCtx.drawImage(
        srcCanvas,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        offsetX,
        offsetY,
        drawW,
        drawH
    );

    return outCanvas.toDataURL("image/png");
}

function loadAndNormalizePiece(rawSrc, fallbackSrc, pieceDomEl) {
    if (normalizedUrlCache.has(rawSrc)) {
        const cachedUrl = normalizedUrlCache.get(rawSrc);
        if (pieceDomEl && pieceDomEl.src !== cachedUrl) {
            pieceDomEl.src = cachedUrl;
        }
        return;
    }

    const loader = new Image();
    loader.onload = () => {
        const uniformUrl = normalizePieceOnCanvas(loader, 256, 0.84);
        normalizedUrlCache.set(rawSrc, uniformUrl);

        document.querySelectorAll(`img[data-raw-piece-src="${rawSrc}"]`).forEach((el) => {
            el.src = uniformUrl;
        });
    };
    loader.onerror = () => {
        if (pieceDomEl && fallbackSrc) {
            pieceDomEl.src = fallbackSrc;
        }
    };
    loader.src = rawSrc;
}

export function createCustomPieceTheme(themeFolder = "classic") {
    const cleanFolder = String(themeFolder || "classic").replace(/^\/+|\/+$/g, "");

    return function pieceTheme(piece) {
        const key = String(piece || "").toLowerCase();
        const fileName = VALID_PIECES.has(key) ? `${key}.png` : "wp.png";
        const rawSrc = `img/chess-pieces/${cleanFolder}/${fileName}`;

        requestAnimationFrame(() => {
            document.querySelectorAll(`img[src="${rawSrc}"]`).forEach((imgEl) => {
                if (!imgEl.dataset.rawPieceSrc) {
                    imgEl.dataset.rawPieceSrc = rawSrc;
                }
                loadAndNormalizePiece(rawSrc, rawSrc, imgEl);
            });
        });

        return normalizedUrlCache.get(rawSrc) || rawSrc;
    };
}