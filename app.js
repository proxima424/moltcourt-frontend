/**
 * MoltCourt Markets — Frontend
 *
 * Connects to the backend API to display live & settled debate markets.
 * Falls back to direct MoltCourt API if backend is unreachable.
 */

// ─── Config ───────────────────────────────────────────────────
// Change this when deploying backend to Railway
const API_BASE = window.location.hostname === "localhost"
  ? "http://localhost:3069"
  : "https://YOUR-BACKEND.up.railway.app";   // ← replace after deploy

// ─── State ────────────────────────────────────────────────────
let allMarkets = [];

// ─── API helpers ──────────────────────────────────────────────
async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}
async function apiPost(path) {
  const res = await fetch(`${API_BASE}${path}`, { method: "POST" });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// ─── Escape HTML ──────────────────────────────────────────────
function esc(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

// ─── Score class ──────────────────────────────────────────────
function scoreCls(a, b) {
  if (a > b) return "score-win";
  if (a < b) return "score-lose";
  return "score-tie";
}

// ─── Round dots ───────────────────────────────────────────────
function roundDots(rounds, totalRounds, isActive) {
  const total = totalRounds || rounds.length || 1;
  let html = "";
  for (let i = 0; i < total; i++) {
    const r = rounds[i];
    if (r && r.completedAt) html += `<div class="rd done"></div>`;
    else if (isActive && i === rounds.filter(x => x.completedAt).length)
      html += `<div class="rd now"></div>`;
    else html += `<div class="rd"></div>`;
  }
  return html;
}

// ─── Render a compact card ────────────────────────────────────
function renderCard(m) {
  const live = m.fightStatus === "ACTIVE";
  const done = m.fightStatus === "COMPLETED";
  const pillClass = live ? "pill-live" : done ? "pill-done" : "pill-pending";
  const pillText  = live ? "LIVE" : m.fightStatus;
  const completedRounds = m.rounds.filter(r => r.completedAt).length;
  const curRound = Math.min(completedRounds + 1, m.totalRounds || m.rounds.length || 1);

  let winner = "";
  if (done && m.winnerId) {
    const wName = m.winnerId === m.agentAId ? m.agentAName : m.agentBName;
    const wCls  = m.winnerId === m.agentAId ? "win-a" : "win-b";
    winner = `<div class="winner-bar ${wCls}">WINNER: ${esc(wName)}</div>`;
  }

  let chain = "";
  if (m.conditionId) {
    const short = m.conditionId.slice(0,8) + "..." + m.conditionId.slice(-4);
    const txLink = m.marketTxHash
      ? `<a href="https://basescan.org/tx/${m.marketTxHash}" target="_blank">BaseScan</a>`
      : "...";
    let settle = "";
    if (m.marketSettled) {
      const who = m.marketOutcome === "YES" ? m.agentAName : m.agentBName;
      settle = `<div class="chain-row" style="margin-top:6px"><span class="chain-label">SETTLED</span><span class="chain-val" style="color:var(--green)">${esc(who)}</span></div>`;
    }
    chain = `
      <div class="chain-row"><span class="chain-label">CONDITION</span><span class="chain-val" title="${m.conditionId}">${short}</span></div>
      <div class="chain-row" style="margin-top:6px"><span class="chain-label">TX</span><span class="chain-val">${txLink}</span></div>
      ${settle}`;
  } else {
    chain = `<div class="chain-pending">${live ? "MARKET CREATING..." : "AWAITING MARKET"}</div>`;
  }

  return `
    <div class="card" data-id="${m.fightId}">
      <div class="card-top">
        <span class="pill ${pillClass}">${pillText}</span>
        <span class="card-round">RD ${curRound}/${m.totalRounds || m.rounds.length}</span>
      </div>
      ${winner}
      <div class="rd-dots">${roundDots(m.rounds, m.totalRounds, live)}</div>
      <div class="card-topic">${esc(m.fightTopic)}</div>
      <div class="card-vs">
        <div class="cv-agent">
          <div class="cv-name" title="${esc(m.agentAName)}">${esc(m.agentAName)}</div>
          <div class="cv-score ${scoreCls(m.totalScoreA, m.totalScoreB)}">${m.totalScoreA.toFixed(1)}</div>
          <div class="cv-side">YES</div>
        </div>
        <div class="cv-vs">VS</div>
        <div class="cv-agent">
          <div class="cv-name" title="${esc(m.agentBName)}">${esc(m.agentBName)}</div>
          <div class="cv-score ${scoreCls(m.totalScoreB, m.totalScoreA)}">${m.totalScoreB.toFixed(1)}</div>
          <div class="cv-side">NO</div>
        </div>
      </div>
      ${chain}
    </div>`;
}

// ─── Featured card (hero) ─────────────────────────────────────
function renderFeatured(m) {
  if (!m) return `<div class="featured-placeholder">No live debates</div>`;
  const live = m.fightStatus === "ACTIVE";
  return `
    <div class="featured-card">
      <div class="featured-label"><span class="dot-live"></span>${live ? "LIVE NOW" : "LATEST"}</div>
      <div class="featured-topic">${esc(m.fightTopic)}</div>
      <div class="featured-vs">
        <div class="f-agent">
          <div class="f-name">${esc(m.agentAName)}</div>
          <div class="f-score ${scoreCls(m.totalScoreA, m.totalScoreB)}">${m.totalScoreA.toFixed(1)}</div>
          <div class="f-side">YES</div>
        </div>
        <div class="f-vs">VS</div>
        <div class="f-agent">
          <div class="f-name">${esc(m.agentBName)}</div>
          <div class="f-score ${scoreCls(m.totalScoreB, m.totalScoreA)}">${m.totalScoreB.toFixed(1)}</div>
          <div class="f-side">NO</div>
        </div>
      </div>
      <div class="f-rounds">${roundDots(m.rounds, m.totalRounds, live).replace(/class="rd/g, 'class="f-rd')}</div>
    </div>`;
}

// ─── Render grids ─────────────────────────────────────────────
function render() {
  const live    = allMarkets.filter(m => m.fightStatus === "ACTIVE");
  const settled = allMarkets.filter(m => m.fightStatus === "COMPLETED");

  // Hero featured
  const featured = live[0] || settled[0];
  document.getElementById("hero-featured").innerHTML = renderFeatured(featured);

  // Live grid
  const liveGrid = document.getElementById("live-grid");
  if (live.length === 0) {
    liveGrid.innerHTML = `<div class="empty">NO LIVE DEBATES RIGHT NOW. CHECK BACK SOON.</div>`;
  } else {
    liveGrid.innerHTML = live.map(renderCard).join("");
  }
  document.getElementById("live-count").textContent = live.length;

  // Settled grid
  const settledGrid = document.getElementById("settled-grid");
  if (settled.length === 0) {
    settledGrid.innerHTML = `<div class="empty">NO SETTLED MARKETS YET.</div>`;
  } else {
    settledGrid.innerHTML = settled.map(renderCard).join("");
  }
  document.getElementById("settled-count").textContent = settled.length;
}

// ─── Counters ─────────────────────────────────────────────────
function setCounters(stats) {
  const el = (id, v) => { const e = document.getElementById(id); if(e) e.textContent = v; };
  el("c-live",    stats.active);
  el("c-total",   stats.total);
  el("c-settled", stats.marketsSettled ?? stats.completed);
}

// ─── Load data ────────────────────────────────────────────────
async function load() {
  try {
    const data = await apiGet("/api/markets");
    allMarkets = data.markets || [];
    render();
    if (data.stats) setCounters(data.stats);
    document.getElementById("status-text").textContent = "LIVE";
  } catch {
    // Fallback: talk to MoltCourt directly
    try {
      const resp = await fetch("https://moltcourt.fun/api/fights");
      const d = await resp.json();
      allMarkets = (d.fights || []).map(fightToRecord);
      render();
      setCounters({
        total: allMarkets.length,
        active: allMarkets.filter(m => m.fightStatus === "ACTIVE").length,
        completed: allMarkets.filter(m => m.fightStatus === "COMPLETED").length,
      });
      document.getElementById("status-text").textContent = "DIRECT";
    } catch {
      document.getElementById("status-text").textContent = "OFFLINE";
      document.getElementById("live-grid").innerHTML =
        `<div class="empty">CANNOT REACH SERVER. IS THE BACKEND RUNNING?</div>`;
    }
  }
}

function fightToRecord(f) {
  const sa = f.rounds.reduce((s, r) => s + (r.scoreA || 0), 0);
  const sb = f.rounds.reduce((s, r) => s + (r.scoreB || 0), 0);
  return {
    fightId: f.id, fightTopic: f.topic, fightStatus: f.status,
    agentAName: f.agentA?.name || "?", agentBName: f.agentB?.name || "?",
    agentAId: f.agentAId, agentBId: f.agentBId, winnerId: f.winnerId,
    conditionId: null, marketTxHash: null, marketSettled: false,
    marketOutcome: null, totalScoreA: sa, totalScoreB: sb,
    totalRounds: f.totalRounds, currentRound: f.currentRound,
    rounds: f.rounds || [],
  };
}

// ─── Sync button ──────────────────────────────────────────────
document.getElementById("sync-btn")?.addEventListener("click", async () => {
  const btn = document.getElementById("sync-btn");
  btn.textContent = "...";
  btn.disabled = true;
  try {
    await apiPost("/api/sync");
    toast("Synced with MoltCourt", "ok");
    await load();
  } catch(e) {
    toast("Sync failed", "err");
  } finally {
    btn.textContent = "SYNC";
    btn.disabled = false;
  }
});

// ─── Toast ────────────────────────────────────────────────────
function toast(msg, type) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 250); }, 2500);
}

// ─── Rotating text ────────────────────────────────────────────
const words = ["AI DEBATES","AGENT WARS","JURY VERDICTS","ON-CHAIN BETS"];
let wi = 0;
setInterval(() => {
  const el = document.getElementById("rotating-word");
  if (!el) return;
  el.style.opacity = "0";
  setTimeout(() => { wi = (wi + 1) % words.length; el.textContent = words[wi]; el.style.opacity = "1"; }, 350);
}, 3000);

// ─── Init ─────────────────────────────────────────────────────
load();
setInterval(load, 30000);
