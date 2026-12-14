const STORAGE_KEY = "chess_variants_lang";

export const TRANSLATIONS = {
    vi: {
        // Common & Auth
        loginRegister: "Đăng nhập / Đăng ký",
        firebaseAccount: "👤 Tài khoản Firebase",
        loginTab: "Đăng nhập",
        registerTab: "Đăng ký",
        displayNameLabel: "Tên hiển thị",
        displayNamePlaceholder: "Ví dụ: Anh Hùng",
        emailLabel: "Email",
        passwordLabel: "Mật khẩu (tối thiểu 6 ký tự)",
        loginBtn: "Đăng nhập",
        createAccountBtn: "Tạo tài khoản",
        orDivider: "hoặc",
        googleBtn: "G Tiếp tục với Google",
        logoutBtn: "Đăng xuất",
        guestName: "Khách",
        authErrorPrefix: "Lỗi xác thực: ",
        googleErrorPrefix: "Lỗi Google Sign-In: ",

        // Home page
        homeTitle: "Chess Variants Hub - Trang Chủ",
        pillTag: "Firebase Auth & Firestore • Web Chess AI",
        heroHeading: "Chơi Cờ Vua, Biến Thể Độc Lạ & Đấu Bot AI",
        heroDesc: "Thi đấu với <strong>Stockfish AI</strong> trong cờ vua tiêu chuẩn hoặc các biến thể <strong>King of the Hill</strong> và <strong>Three-Check</strong>.",
        enterBoardBtn: "▶ Vào Bàn Cờ Ngay",
        statGames: "Trận đã chơi",
        statWins: "Trận thắng",
        statModeLabel: "Lưu Firestore",
        featStdTitle: "Cờ Vua Tiêu Chuẩn",
        featStdDesc: "Đầy đủ luật nhập thành, bắt tốt qua đường, phong cấp và Bot AI nhiều cấp độ.",
        featVarTitle: " King of the Hill & Three-Check",
        featVarDesc: "Đưa Vua chiếm 4 ô trung tâm (d4, d5, e4, e5) hoặc chiếu tướng đối thủ đủ 3 lần để thắng nhanh.",
        featEvalTitle: "📊 Eval Bar Sau Ván Đấu",
        featEvalDesc: "Ẩn thanh đánh giá khi đang giao tranh; tự động hiện lên khi ván kết thúc để soi lại thế trận.",
        historyHeading: "Lịch sử ván đấu gần đây",
        loginToSyncHistory: "Đăng nhập để đồng bộ lịch sử ván đấu trên Firestore.",
        loginToViewHistory: "Đăng nhập để xem lịch sử ván đấu của bạn.",
        noMatchesYet: "Chưa có trận đấu nào được lưu. Vào bàn cờ và hoàn thành một ván nhé!",
        movesSuffix: "nước",
        resultWin: "Thắng",
        resultLoss: "Thua",
        resultDraw: "Hòa",

        // Game page
        gameTitle: "Bàn Cờ - Chess Variants & AI",
        backHome: "← Trang chủ",
        botWaiting: "Đang chờ...",
        botThinking: "Đang suy nghĩ...",
        whiteSide: "Trắng",
        blackSide: "Đen",
        syncConnected: "Đã kết nối Firestore (tự lưu kết quả)",
        syncGuest: "Chưa đăng nhập (không lưu Firestore)",
        modeLabel: "Chế độ chơi (Biến thể):",
        modeStandard: "Cờ Vua Tiêu Chuẩn",
        modeKoth: "Vua lên đồi",
        modeThreeCheck: "Chiếu 3 lần",
        botLevelLabel: "Độ khó Bot:",
        lvl1: "Cấp 1 - Mới tập chơi (400)",
        lvl5: "Cấp 5 - Trung bình (1200)",
        lvl12: "Cấp 12 - Cao thủ (2000)",
        lvl20: "Cấp 20 - Đại kiện tướng (3000+)",
        movesHeader: "Lịch sử nước đi",
        resetBtn: "▶ Ván Mới",
        undoBtn: "↩ Đi lại",
        evalHiddenHint: "🔒 Eval Bar ẩn khi đang đấu — sẽ mở khi trận đấu kết thúc.",
        evalShownHint: "📊 Trận đấu đã kết thúc — đang hiển thị Eval Bar.",
        turnWhite: "Lượt của quân Trắng",
        turnBlackBot: "Lượt của Đen (Bot)",
        inCheckSuffix: " (Bị chiếu!)",
        checksCounter: (w, b) => ` | Chiếu: Trắng (${w}/3) - Đen (${b}/3)`,
        checkmateWinWhite: "🏆 Chiếu hết! Trắng thắng.",
        checkmateWinBlack: "🏆 Chiếu hết! Đen thắng.",
        drawGame: "🤝 Ván đấu hòa!",
        kothWinWhite: "🏆 Trắng thắng (Vua lên đỉnh trung tâm)!",
        kothWinBlack: "🏆 Đen thắng (Vua lên đỉnh trung tâm)!",
        threeCheckWinWhite: "Trắng thắng (Chiếu đủ 3 lần)!",
        threeCheckWinBlack: "Đen thắng (Chiếu đủ 3 lần)!",
        startGameBtn: "▶ Bắt đầu trận đấu",
        readyToStart: "Nhấn 'Bắt đầu trận đấu' để khởi động ván cờ",
        premoveSet: (count) => `Đã đặt ${count} premove — chờ Bot đi`,
        replayViewingMove: (moveSan, moveNumber) => `🔍 Đang xem lại nước ${moveNumber}: ${moveSan}`,
        backToLiveBtn: "⏩ Về thế cờ hiện tại",
        prevMoveBtn: "◀ Trước",
        nextMoveBtn: "Sau ▶",
        resignBtn: "🏳 Đầu hàng",
        resignedLoss: "🏳 Trắng đã đầu hàng! Đen thắng.",
        navHome: "Trang chủ",
        navBoard: "Bàn cờ",
        navReview: "Phân tích ván đấu",
        openReviewPageBtn: "📊 Mở trang Game Review",
        startReviewAndOpenBtn: "▶ Start Review",
        reviewPageTitle: "Game Review - Phân Tích Ván Đấu",
        reviewNoGameData: "Chưa có ván đấu nào để phân tích. Hãy hoàn thành một ván ở Bàn cờ trước.",
        backToBoardBtn: "← Quay lại Bàn cờ",
        evalAtMove: (moveNum, san) => `Nước ${moveNum} (${san})`,
        modeKnightmare: "Kỵ sĩ ác mộng",

        setting: "Cài đặt",
        settingsTitle: "Cài đặt bàn cờ và quân cờ",
        chessPieces: "Quân cờ",
        chessBoard: "Màu bàn cờ",
        premoveSetting: "Bật Premove",
        premoveOff: "Tắt",
        premoveSingle: "1 premove",
        premoveMulti: "Nhiều premove",
        lightSquare: "Ô sáng",
        darkSquare: "Ô tối",
        defaultBtn: "Mặc định",
        saveBtn: "Lưu và áp dụng",
        // Board Presets
        classicGreen: "Xanh cổ điển",
        chocolate: "Socola nâu",
        slate: "Xanh đá",
        purple: "Tím trầm",
        pink: "Màu hồng sáng",
        icySea: "Biển băng",
        wood: "Gỗ ấm",
        custom: "Màu tùy chỉnh",
        //Chess Pieces Presets
        classic: "Cổ điển",
        neo: "Neo",

        startReviewAndOpenBtn: "▶ Bắt đầu phân tích",
        gameReviewTitle: "Xem lại ván đấu",
        startReviewBtn: "Bắt đầu phân tích",
        analyzingMoves: (cur, tot) => `Phân tích (${cur}/${tot})...`,
        reviewReady: (tot) => `Phân tích xong ${tot} nước`,
        reviewWaitingEnd: "Hoàn thành ván để phân tích",
        gameRatingLabel: "Đánh giá ván đấu",
        openingLabel: "Khai cuộc",
        middlegameLabel: "Trung cuộc",
        catBrilliant: "Thiên tài",
        catGreat: "Tuyệt",
        catBest: "Tốt nhất",
        catExcellent: "Xuất sắc",
        catGood: "Tốt",
        catBook: "Sách",
        catInaccuracy: "Không chính xác",
        catMistake: "Sai lầm",
        catMiss: "Bỏ lỡ",
        catBlunder: "Sai lầm nghiêm trọng",
    },
    en: {
        // Common & Auth
        loginRegister: "Sign In / Sign Up",
        firebaseAccount: "👤 Firebase Account",
        loginTab: "Sign In",
        registerTab: "Sign Up",
        displayNameLabel: "Display Name",
        displayNamePlaceholder: "e.g. Anh Hung",
        emailLabel: "Email",
        passwordLabel: "Password (min 6 characters)",
        loginBtn: "Sign In",
        createAccountBtn: "Create Account",
        orDivider: "or",
        googleBtn: "G Continue with Google",
        logoutBtn: "Sign Out",
        guestName: "Guest",
        authErrorPrefix: "Auth error: ",
        googleErrorPrefix: "Google Sign-In error: ",

        // Home page
        homeTitle: "Chess Variants Hub - Home",
        pillTag: "Firebase Auth & Firestore • Web Chess AI",
        heroHeading: "Play Chess, Special Variants & Bot AI",
        heroDesc: "Compete against <strong>Stockfish AI</strong> in standard chess or variants like <strong>King of the Hill</strong> and <strong>Three-Check</strong>.",
        enterBoardBtn: "▶ Enter Chessboard",
        statGames: "Games Played",
        statWins: "Games Won",
        statModeLabel: "Firestore Sync",
        featStdTitle: "Standard Chess",
        featStdDesc: "Full castling, en passant, promotion rules, and multi-level Stockfish AI.",
        featVarTitle: " King of the Hill & Three-Check",
        featVarDesc: "Bring your King to the 4 center squares (d4, d5, e4, e5) or deliver 3 checks to win fast.",
        featEvalTitle: "📊 Post-Game Eval Bar",
        featEvalDesc: "Hidden while playing for tension; automatically revealed at game over to review evaluation.",
        historyHeading: "Recent Matches",
        loginToSyncHistory: "Sign in to sync match history on Firestore.",
        loginToViewHistory: "Sign in to view your match history.",
        noMatchesYet: "No matches saved yet. Head to the board and finish a game!",
        movesSuffix: "moves",
        resultWin: "Win",
        resultLoss: "Loss",
        resultDraw: "Draw",
        gameReviewTitle: "Game Review",
        startReviewBtn: "Start Review",
        analyzingMoves: (cur, tot) => `Analyzing (${cur}/${tot})...`,
        reviewReady: (tot) => `Analyzed ${tot} moves`,
        reviewWaitingEnd: "Finish a game to review",
        gameRatingLabel: "Game Rating",
        openingLabel: "Opening",
        middlegameLabel: "Middlegame",
        catBrilliant: "Brilliant",
        catGreat: "Great",
        catBest: "Best",
        catExcellent: "Excellent",
        catGood: "Good",
        catBook: "Book",
        catInaccuracy: "Inaccuracy",
        catMistake: "Mistake",
        catMiss: "Miss",
        catBlunder: "Blunder",

        // Game page
        gameTitle: "Chessboard - Chess Variants & AI",
        backHome: "← Home",
        botWaiting: "Waiting...",
        botThinking: "Thinking...",
        whiteSide: "White",
        blackSide: "Black",
        syncConnected: "Connected to Firestore (auto-saving)",
        syncGuest: "Signed out (not saving to Firestore)",
        modeLabel: "Game Mode (Variant):",
        modeStandard: "Standard Chess",
        modeKoth: " King of the Hill",
        modeThreeCheck: "Three-Check",
        botLevelLabel: "Bot Difficulty:",
        lvl1: "Level 1 - Beginner (400)",
        lvl5: "Level 5 - Intermediate (1200)",
        lvl12: "Level 12 - Advanced (2000)",
        lvl20: "Level 20 - Grandmaster (3000+)",
        movesHeader: "Move History",
        resetBtn: "▶ New Game",
        undoBtn: "↩ Undo",
        evalHiddenHint: "🔒 Eval Bar is hidden during play — opens when the game ends.",
        evalShownHint: "📊 Game over — showing post-match Eval Bar.",
        turnWhite: "White to move",
        turnBlackBot: "Black (Bot) to move",
        inCheckSuffix: " (In check!)",
        checksCounter: (w, b) => ` | Checks: White (${w}/3) - Black (${b}/3)`,
        checkmateWinWhite: "🏆 Checkmate! White wins.",
        checkmateWinBlack: "🏆 Checkmate! Black wins.",
        drawGame: "🤝 Game drawn!",
        kothWinWhite: "🏆 White wins (King of the Hill)!",
        kothWinBlack: "🏆 Black wins (King of the Hill)!",
        threeCheckWinWhite: "White wins (Three-Check)!",
        threeCheckWinBlack: "Black wins (Three-Check)!",
        startGameBtn: "▶ Start Match",
        readyToStart: "Click 'Start Match' to begin the game",
        premoveSet: (count) => `${count} premove set — waiting for Bot`,
        replayViewingMove: (moveSan, moveNumber) => `🔍 Reviewing move ${moveNumber}: ${moveSan}`,
        backToLiveBtn: "⏩ Back to Live",
        prevMoveBtn: "◀ Prev",
        nextMoveBtn: "Next ▶",
        gameReviewTitle: "Game Review",
        startReviewBtn: "Start Review",
        analyzingMoves: (cur, tot) => `Đang phân tích (${cur}/${tot})...`,
        reviewReady: (tot) => `Đã phân tích ${tot} nước`,
        reviewWaitingEnd: "Hoàn thành ván để phân tích",
        gameRatingLabel: "Game Rating",
        openingLabel: "Opening",
        middlegameLabel: "Middlegame",
        catBrilliant: "Brilliant",
        catGreat: "Great",
        catBest: "Best",
        catExcellent: "Excellent",
        catGood: "Good",
        catBook: "Book",
        catInaccuracy: "Inaccuracy",
        catMistake: "Mistake",
        catMiss: "Miss",
        catBlunder: "Blunder",
        resignBtn: "🏳 Resign",
        resignedLoss: "🏳 White resigned! Black wins.",
        navHome: "Home",
        navBoard: "Board",
        navReview: "Game Review",
        openReviewPageBtn: "📊 Open Game Review Page",
        startReviewAndOpenBtn: "▶ Start Review",
        reviewPageTitle: "Game Review - Match Analysis",
        reviewNoGameData: "No finished game data found. Finish a match on the board first.",
        backToBoardBtn: "← Back to Board",
        evalAtMove: (moveNum, san) => `Move ${moveNum} (${san})`,
        modeKnightmare: "Knightmare",

        setting: "Settings",
        settingsTitle: "Chessboard & Pieces Settings",
        chessPieces: "Chess Pieces",
        chessBoard: "Chess Board",
        premoveSetting: "Enable Premove",
        premoveOff: "Off",
        premoveSingle: "One premove",
        premoveMulti: "Multiple premoves",
        lightSquare: "Light Square",
        darkSquare: "Dark Square",
        defaultBtn: "Default",
        saveBtn: "Save & Apply",
        // Board Presets
        classicGreen: "Classic Green",
        chocolate: "Chocolate Brown",
        slate: "Slate Blue",
        purple: "Deep Purple",
        pink: "Pink Glow",
        icySea: "Icy Sea",
        wood: "Warm Wood",
        custom: "Custom Colors",
        //Chess Pieces Presets
        classic: "Classic",
        neo: "Neo"
    }
};

export function getLang() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "en" ? "en" : "vi";
}

export function setLang(lang) {
    const normalized = lang === "en" ? "en" : "vi";
    localStorage.setItem(STORAGE_KEY, normalized);
    document.documentElement.lang = normalized;
    window.dispatchEvent(new CustomEvent("langchange", { detail: { lang: normalized } }));
}

export function t(key) {
    const lang = getLang();
    return TRANSLATIONS[lang][key] ?? TRANSLATIONS.vi[key] ?? key;
}

export function applyStaticTranslations() {
    const lang = getLang();
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        const val = t(key);
        if (typeof val === "string") el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
        const key = el.getAttribute("data-i18n-html");
        const val = t(key);
        if (typeof val === "string") el.innerHTML = val;
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
        const key = el.getAttribute("data-i18n-placeholder");
        const val = t(key);
        if (typeof val === "string") el.setAttribute("placeholder", val);
    });

    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
        btn.classList.toggle("active-lang", btn.getAttribute("data-lang-btn") === lang);
    });
}

export function initLangSwitcher() {
    document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
            setLang(btn.getAttribute("data-lang-btn"));
            applyStaticTranslations();
        });
    });
    applyStaticTranslations();
    initSidebarToggle();
}

function initSidebarToggle() {
    const toggleBtn = document.getElementById("btn-toggle-sidebar");
    if (!toggleBtn) return;

    const storageKey = "illegal_chess_sidebar_expanded";
    let expanded = false;
    try {
        const saved = localStorage.getItem(storageKey);
        expanded = saved === "true";
    } catch (_) {
        // Giữ trạng thái mặc định nếu localStorage không khả dụng.
    }

    function applyState() {
        document.body.classList.toggle("sidebar-expanded", expanded);
        toggleBtn.setAttribute("aria-expanded", String(expanded));
        toggleBtn.setAttribute("aria-label", expanded ? "Thu gọn sidebar" : "Mở rộng sidebar");
        const toggleIcon = toggleBtn.querySelector("img");
        if (toggleIcon) {
            toggleIcon.src = expanded
                ? "img/other/collapse.png"
                : "img/other/expand-icon.png";
        }

        const brandLogo = document.getElementById("sidebar-brand-logo");
        if (brandLogo) {
            brandLogo.src = expanded
                ? "img/other/logo-extend.png"
                : "img/other/logo-collapse.png";
        }
    }

    toggleBtn.addEventListener("click", () => {
        expanded = !expanded;
        try {
            localStorage.setItem(storageKey, String(expanded));
        } catch (_) {
            // Không chặn thao tác nếu localStorage không khả dụng.
        }
        applyState();
    });

    applyState();
}