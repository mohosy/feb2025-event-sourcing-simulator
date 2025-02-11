const eventTypeEl = document.getElementById("eventType");
const amountEl = document.getElementById("amount");
const snapshotEveryEl = document.getElementById("snapshotEvery");
const balanceEl = document.getElementById("balance");
const statusEl = document.getElementById("status");
const versionEl = document.getElementById("version");
const snapshotsEl = document.getElementById("snapshots");
const eventsEl = document.getElementById("events");
const explainEl = document.getElementById("explain");
const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");

let eventLog = [];
let snapshotStore = [];
let aggregate = { balance: 0, frozen: false, version: 0 };

function appendEvent(type, amount = 0, reason = "manual") {
  eventLog.push({
    id: crypto.randomUUID().slice(0, 8),
    ts: new Date().toISOString(),
    type,
    amount,
    reason
  });

  if (eventLog.length % Number(snapshotEveryEl.value) === 0) {
    snapshotStore.push({ version: aggregate.version, state: { ...aggregate } });
  }

  reduceFromEvent(eventLog[eventLog.length - 1]);
  render();
}

function reduceFromEvent(evt) {
  if (evt.type === "credit" && !aggregate.frozen) aggregate.balance += evt.amount;
  if (evt.type === "debit" && !aggregate.frozen) aggregate.balance -= evt.amount;
  if (evt.type === "fee") aggregate.balance -= evt.amount;
  if (evt.type === "freeze") aggregate.frozen = true;
  if (evt.type === "unfreeze") aggregate.frozen = false;
  aggregate.version += 1;
}

function replay() {
  let replayState = { balance: 0, frozen: false, version: 0 };
  const balances = [0];

  const baseSnapshot = snapshotStore.at(-1);
  let startIdx = 0;

  if (baseSnapshot) {
    replayState = { ...baseSnapshot.state };
    startIdx = baseSnapshot.version;
  }

  const pending = eventLog.slice(startIdx);
  let i = 0;

  const timer = setInterval(() => {
    if (i >= pending.length) {
      clearInterval(timer);
      aggregate = replayState;
      render(balances);
      explainEl.textContent = `Replay complete. Recovered from snapshot version ${baseSnapshot?.version || 0} and applied ${pending.length} events.`;
      return;
    }

    const evt = pending[i];
    if (evt.type === "credit" && !replayState.frozen) replayState.balance += evt.amount;
    if (evt.type === "debit" && !replayState.frozen) replayState.balance -= evt.amount;
    if (evt.type === "fee") replayState.balance -= evt.amount;
    if (evt.type === "freeze") replayState.frozen = true;
    if (evt.type === "unfreeze") replayState.frozen = false;
    replayState.version += 1;

    balances.push(replayState.balance);
    i += 1;
    draw(balances);
  }, 120);
}

function render(preset = null) {
  balanceEl.textContent = `$${aggregate.balance.toFixed(2)}`;
  statusEl.textContent = aggregate.frozen ? "FROZEN" : "ACTIVE";
  versionEl.textContent = String(aggregate.version);
  snapshotsEl.textContent = String(snapshotStore.length);

  eventsEl.innerHTML = eventLog
    .map((e, idx) => `<li>#${idx + 1} <strong>${e.type.toUpperCase()}</strong> ${e.amount ? `$${e.amount}` : ""} <em>${e.reason}</em></li>`)
    .reverse()
    .join("");

  const balances = preset || computeBalances();
  draw(balances);
}

function computeBalances() {
  let state = { balance: 0, frozen: false };
  const series = [0];
  eventLog.forEach((e) => {
    if (e.type === "credit" && !state.frozen) state.balance += e.amount;
    if (e.type === "debit" && !state.frozen) state.balance -= e.amount;
    if (e.type === "fee") state.balance -= e.amount;
    if (e.type === "freeze") state.frozen = true;
    if (e.type === "unfreeze") state.frozen = false;
    series.push(state.balance);
  });
  return series;
}

function draw(series) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#101b19";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 24;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  ctx.strokeStyle = "#32524f";
  ctx.strokeRect(pad, pad, w, h);

  const minY = Math.min(...series, -10);
  const maxY = Math.max(...series, 10);

  ctx.beginPath();
  ctx.strokeStyle = "#7de8c8";
  ctx.lineWidth = 2;

  series.forEach((v, i) => {
    const x = pad + (w * i) / Math.max(series.length - 1, 1);
    const y = pad + h * (1 - (v - minY) / Math.max(maxY - minY, 1e-9));
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function seed() {
  const types = ["credit", "debit", "fee", "credit", "credit", "debit", "freeze", "unfreeze"];
  for (let i = 0; i < 12; i += 1) {
    const type = types[Math.floor(Math.random() * types.length)];
    const amount = ["freeze", "unfreeze"].includes(type) ? 0 : 5 + Math.floor(Math.random() * 80);
    appendEvent(type, amount, "seed");
  }
}

function reset() {
  eventLog = [];
  snapshotStore = [];
  aggregate = { balance: 0, frozen: false, version: 0 };
  explainEl.textContent = "Stream cleared.";
  render();
}

document.getElementById("append").addEventListener("click", () => {
  const type = eventTypeEl.value;
  const amount = Number(amountEl.value);
  appendEvent(type, amount, "manual");
});
document.getElementById("replay").addEventListener("click", replay);
document.getElementById("seed").addEventListener("click", seed);
document.getElementById("reset").addEventListener("click", reset);

render();
