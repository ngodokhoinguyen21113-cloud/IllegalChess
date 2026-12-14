import {
    auth,
    db,
    googleProvider,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    signInWithPopup,
    updateProfile,
    doc,
    getDoc,
    setDoc
} from "./firebase-config.js";
import { t, initLangSwitcher, applyStaticTranslations } from "./i18n.js";
import { saveReviewSessionPayload } from "./game-review.js";

const modal = document.getElementById("auth-modal");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const nameField = document.getElementById("name-field");
const authForm = document.getElementById("auth-form");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authError = document.getElementById("auth-error");
const navAuthArea = document.getElementById("nav-auth-area");

let mode = "login";
let lastUser = null;

function getLocalStorageKey(uid) {
    return `illegal_chess_profile_${uid}`;
}

function readLocalUserData(user) {
    try {
        const raw = localStorage.getItem(getLocalStorageKey(user.uid));
        if (raw) return JSON.parse(raw);
    } catch (_) {
        // Bỏ qua lỗi đọc localStorage
    }
    return {
        email: user.email || "",
        displayName: user.displayName || (user.email ? user.email.split("@")[0] : "Player"),
        gamesPlayed: 0,
        gamesWon: 0,
        matches: []
    };
}

function writeLocalUserData(uid, data) {
    try {
        localStorage.setItem(getLocalStorageKey(uid), JSON.stringify(data));
    } catch (_) {
        // Bỏ qua lỗi ghi localStorage
    }
}

function mergeMatchesList(localMatches = [], remoteMatches = []) {
    const map = new Map();
    [...localMatches, ...remoteMatches].forEach((m, idx) => {
        const key = m && m.playedAt ? `${m.playedAt}_${m.movesCount || 0}` : `idx_${idx}_${JSON.stringify(m)}`;
        if (!map.has(key)) {
            map.set(key, m);
        }
    });
    return Array.from(map.values()).sort((a, b) => (a.playedAt || 0) - (b.playedAt || 0));
}

function openModal(selectedMode = "login") {
    mode = selectedMode;
    authError.textContent = "";
    modal?.classList.remove("hidden");
    if (mode === "login") {
        tabLogin?.classList.add("active");
        tabRegister?.classList.remove("active");
        nameField?.classList.add("hidden");
        if (authSubmitBtn) authSubmitBtn.textContent = t("loginBtn");
    } else {
        tabRegister?.classList.add("active");
        tabLogin?.classList.remove("active");
        nameField?.classList.remove("hidden");
        if (authSubmitBtn) authSubmitBtn.textContent = t("createAccountBtn");
    }
}

function closeModal() {
    modal?.classList.add("hidden");
    authForm?.reset();
    if (authError) authError.textContent = "";
}

document.getElementById("btn-open-auth")?.addEventListener("click", () => openModal("login"));
document.getElementById("btn-hero-auth")?.addEventListener("click", () => openModal("login"));
document.getElementById("btn-close-auth")?.addEventListener("click", closeModal);
tabLogin?.addEventListener("click", () => openModal("login"));
tabRegister?.addEventListener("click", () => openModal("register"));

modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
});

async function ensureUserDoc(user, customName = "") {
    if (!user) return null;
    const localData = readLocalUserData(user);
    if (customName) localData.displayName = customName;

    try {
        const userRef = doc(db, "users", user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
            await setDoc(userRef, localData, { merge: true });
            writeLocalUserData(user.uid, localData);
            return localData;
        }
        const remoteData = snap.data() || {};
        const merged = {
            ...localData,
            ...remoteData,
            gamesPlayed: Math.max(localData.gamesPlayed || 0, remoteData.gamesPlayed || 0),
            gamesWon: Math.max(localData.gamesWon || 0, remoteData.gamesWon || 0),
            matches: mergeMatchesList(localData.matches || [], remoteData.matches || [])
        };
        writeLocalUserData(user.uid, merged);
        return merged;
    } catch (err) {
        console.warn("Firestore offline/chưa sẵn sàng, dùng dữ liệu local:", err.message);
        writeLocalUserData(user.uid, localData);
        return localData;
    }
}

authForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (authError) authError.textContent = "";
    const email = document.getElementById("auth-email")?.value.trim() || "";
    const password = document.getElementById("auth-password")?.value || "";
    const displayName = document.getElementById("auth-name")?.value.trim() || "";

    try {
        if (mode === "login") {
            await signInWithEmailAndPassword(auth, email, password);
        } else {
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            if (displayName) {
                await updateProfile(cred.user, { displayName });
            }
            await ensureUserDoc(cred.user, displayName);
        }
        closeModal();
    } catch (err) {
        if (authError) authError.textContent = t("authErrorPrefix") + err.message;
    }
});

document.getElementById("btn-google-login")?.addEventListener("click", async () => {
    if (authError) authError.textContent = "";
    try {
        const result = await signInWithPopup(auth, googleProvider);
        closeModal();
        lastUser = result.user;
        await renderAuthHeader(result.user);
    } catch (err) {
        if (authError) authError.textContent = `Lỗi Google Sign-In: ${err.message}`;
    }
});

function localizeResultLabel(resultText) {
    if (resultText === "Thắng" || resultText === "Win") return t("resultWin");
    if (resultText === "Thua" || resultText === "Loss") return t("resultLoss");
    return t("resultDraw");
}

function openSavedMatchReview(match, user) {
    const moves = Array.isArray(match.verboseMoves) ? match.verboseMoves : [];
    const playerName = user?.displayName || (user?.email ? user.email.split("@")[0] : "Player");

    saveReviewSessionPayload({
        modeLabel: match.modeLabel || "Standard Chess",
        botLevel: match.botLevel || "5",
        playerName,
        statusText: localizeResultLabel(match.resultText),
        verboseMoves: moves,
        summary: match.summary || null
    });

    window.location.href = "review.html";
}

function renderUserProfileData(data, user) {
    const statGamesEl = document.getElementById("stat-games");
    const statWinsEl = document.getElementById("stat-wins");
    const listEl = document.getElementById("recent-matches");

    if (statGamesEl) statGamesEl.textContent = String(data?.gamesPlayed || 0);
    if (statWinsEl) statWinsEl.textContent = String(data?.gamesWon || 0);
    if (!listEl) return;

    const matches = (data?.matches || []).slice(-10).reverse();
    if (!matches.length) {
        listEl.innerHTML = `<p class="muted-text">${t("noMatchesYet")}</p>`;
        return;
    }

    listEl.innerHTML = "";
    matches.forEach((m, index) => {
        const itemBtn = document.createElement("button");
        itemBtn.type = "button";
        itemBtn.className = "match-item saved-match-btn";

        const movesPreview = Array.isArray(m.verboseMoves) && m.verboseMoves.length > 0
            ? ` • ${m.verboseMoves.slice(0, 6).map((mv) => mv.san).join(" ")}...`
            : "";

        itemBtn.innerHTML = `
            <div>
                <strong>#${matches.length - index} ${m.modeLabel || "Chess"}</strong>
                <span class="muted-text"> • Bot Lvl ${m.botLevel || 5} • ${m.movesCount || 0} ${t("movesSuffix")}${movesPreview}</span>
            </div>
            <span class="match-badge ${m.resultClass || "draw"}">${localizeResultLabel(m.resultText)}</span>
        `;

        itemBtn.addEventListener("click", () => openSavedMatchReview(m, user));
        listEl.appendChild(itemBtn);
    });
}

async function loadUserProfile(user) {
    renderUserProfileData(readLocalUserData(user), user);
    const data = await ensureUserDoc(user);
    renderUserProfileData(data, user);
}

async function renderAuthHeader(user) {
    const heroAuthBtn = document.getElementById("btn-hero-auth");
    const statGamesEl = document.getElementById("stat-games");
    const statWinsEl = document.getElementById("stat-wins");
    const listEl = document.getElementById("recent-matches");

    if (user) {
        const name = user.displayName || (user.email ? user.email.split("@")[0] : "Player");
        if (navAuthArea) {
            navAuthArea.innerHTML = `
                <span class="user-chip">👤 ${name}</span>
                <button type="button" id="btn-logout" class="btn-secondary btn-sm"
                    title="${t("logoutBtn")}" aria-label="${t("logoutBtn")}">↪</button>
            `;
            document.getElementById("btn-logout")?.addEventListener("click", () => signOut(auth));
        }
        if (heroAuthBtn) {
            heroAuthBtn.classList.add("hidden");
            heroAuthBtn.style.display = "none";
        }
        await loadUserProfile(user);
    } else {
        if (navAuthArea) {
            navAuthArea.innerHTML = `
                <button type="button" id="btn-nav-login" class="btn-secondary btn-sm"
                    title="${t("loginRegister")}" aria-label="${t("loginRegister")}">👤</button>
            `;
            document.getElementById("btn-nav-login")?.addEventListener("click", () => openModal("login"));
        }
        if (heroAuthBtn) {
            heroAuthBtn.classList.remove("hidden");
            heroAuthBtn.style.display = "";
        }
        if (statGamesEl) statGamesEl.textContent = "0";
        if (statWinsEl) statWinsEl.textContent = "0";
        if (listEl) listEl.innerHTML = `<p class="muted-text">${t("loginToViewHistory")}</p>`;
    }
}

initLangSwitcher();

window.addEventListener("langchange", () => {
    applyStaticTranslations();
    if (authSubmitBtn) {
        authSubmitBtn.textContent = mode === "login" ? t("loginBtn") : t("createAccountBtn");
    }
    renderAuthHeader(lastUser);
});

onAuthStateChanged(auth, async (user) => {
    lastUser = user;
    await renderAuthHeader(user);
});