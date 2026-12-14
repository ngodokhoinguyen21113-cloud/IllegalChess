import {
    auth,
    db,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    googleProvider,
    signOut,
    doc,
    getDoc,
    setDoc
} from "./firebase-config.js";
import { t, initLangSwitcher } from "./i18n.js";
import { saveReviewSessionPayload } from "./game-review.js";

let currentUser = null;
let savedMatches = [];

function getAuthHeaderElements() {
    return {
        openAuthBtn: document.getElementById("btn-open-auth") || document.querySelector("[data-open-auth]"),
        userMenu: document.getElementById("user-profile-box") || document.getElementById("nav-user-badge"),
        userNameEl: document.getElementById("home-user-name") || document.getElementById("profile-display-name"),
        logoutBtn: document.getElementById("btn-logout"),
        authModal: document.getElementById("auth-modal")
    };
}

function renderAuthStateUI(user) {
    const { openAuthBtn, userMenu, userNameEl, logoutBtn, authModal } = getAuthHeaderElements();

    if (user) {
        const displayName = user.displayName || (user.email ? user.email.split("@")[0] : "Player");
        if (openAuthBtn) {
            openAuthBtn.classList.add("hidden");
            openAuthBtn.style.display = "none";
        }
        if (userMenu) {
            userMenu.classList.remove("hidden");
            userMenu.style.display = "inline-flex";
        }
        if (userNameEl) {
            userNameEl.textContent = `👤 ${displayName}`;
        } else if (userMenu) {
            userMenu.textContent = `👤 ${displayName}`;
        }
        if (logoutBtn) {
            logoutBtn.classList.remove("hidden");
            logoutBtn.style.display = "inline-flex";
        }
        if (authModal) {
            authModal.classList.add("hidden");
        }
    } else {
        if (openAuthBtn) {
            openAuthBtn.classList.remove("hidden");
            openAuthBtn.style.display = "inline-flex";
        }
        if (userMenu) {
            userMenu.classList.add("hidden");
        }
        if (logoutBtn) {
            logoutBtn.classList.add("hidden");
        }
    }
}

async function loadUserProfileAndMatches(user) {
    const gamesPlayedEl = document.getElementById("stat-games-played");
    const gamesWonEl = document.getElementById("stat-games-won");
    const historyListEl = document.getElementById("recent-matches-list");

    if (!user) {
        savedMatches = [];
        if (gamesPlayedEl) gamesPlayedEl.textContent = "0";
        if (gamesWonEl) gamesWonEl.textContent = "0";
        renderSavedMatchesList([]);
        return;
    }

    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
        await setDoc(userRef, {
            email: user.email || "",
            displayName: user.displayName || (user.email ? user.email.split("@")[0] : "Player"),
            gamesPlayed: 0,
            gamesWon: 0,
            matches: []
        }, { merge: true });
    }

    const data = snap.exists() ? snap.data() : {};
    if (gamesPlayedEl) gamesPlayedEl.textContent = String(data.gamesPlayed || 0);
    if (gamesWonEl) gamesWonEl.textContent = String(data.gamesWon || 0);

    savedMatches = Array.isArray(data.matches) ? [...data.matches].reverse() : [];
    renderSavedMatchesList(savedMatches);

    if (historyListEl && savedMatches.length === 0) {
        historyListEl.innerHTML = `<p class="muted-text">${t("noMatchesYet") || "Chưa có ván đấu nào được lưu."}</p>`;
    }
}

function openSavedMatchMoves(match) {
    if (!match) return;
    const moves = Array.isArray(match.verboseMoves) ? match.verboseMoves : [];
    const playerName = currentUser?.displayName || (currentUser?.email ? currentUser.email.split("@")[0] : "Player");

    saveReviewSessionPayload({
        modeLabel: match.modeLabel || "Standard Chess",
        botLevel: match.botLevel || "5",
        playerName,
        statusText: match.resultText || "",
        verboseMoves: moves,
        summary: match.summary || null
    });

    window.location.href = "review.html";
}

function renderSavedMatchesList(matches) {
    const container = document.getElementById("recent-matches-list");
    if (!container) return;

    if (!matches.length) {
        container.innerHTML = `<p class="muted-text">Chưa có ván đấu đã lưu. Hãy chơi xong 1 ván để lưu lại.</p>`;
        return;
    }

    container.innerHTML = "";
    matches.forEach((match, idx) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "history-item saved-match-btn";

        const moveCount = Array.isArray(match.verboseMoves)
            ? match.verboseMoves.length
            : (match.movesCount || 0);

        const movesPreview = Array.isArray(match.verboseMoves) && match.verboseMoves.length > 0
            ? match.verboseMoves.slice(0, 8).map((m) => m.san).join(" ")
            : "";

        item.innerHTML = `
            <div class="saved-match-main">
                <div class="saved-match-title">#${matches.length - idx} • ${match.modeLabel || "Chess"} (Lvl ${match.botLevel || 5})</div>
                <div class="saved-match-sub">${moveCount} nước đi${movesPreview ? ` — ${movesPreview}...` : ""}</div>
            </div>
            <span class="result-pill ${match.resultClass || "draw"}">${match.resultText || "Draw"}</span>
        `;

        item.addEventListener("click", () => openSavedMatchMoves(match));
        container.appendChild(item);
    });
}

onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    renderAuthStateUI(user);
    await loadUserProfileAndMatches(user);
});

document.getElementById("btn-google-login")?.addEventListener("click", async () => {
    try {
        const cred = await signInWithPopup(auth, googleProvider);
        currentUser = cred.user;
        renderAuthStateUI(cred.user);
        await loadUserProfileAndMatches(cred.user);
    } catch (err) {
        console.error("Lỗi đăng nhập Google:", err);
    }
});

document.getElementById("btn-logout")?.addEventListener("click", async () => {
    await signOut(auth);
    currentUser = null;
    renderAuthStateUI(null);
    await loadUserProfileAndMatches(null);
});

initLangSwitcher();