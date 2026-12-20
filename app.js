const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d"),
  $ = (i) => document.getElementById(i);
const id = crypto.randomUUID(),
  born = Date.now(),
  rank = String(born) + id,
  channel = new BroadcastChannel("portal-duo-v1"),
  r = 16;
let peer = null,
  own = true,
  drag = null,
  sim = false,
  last = performance.now(),
  seq = 0,
  epoch = rank,
  passes = 0,
  beat;
let ball = { x: innerWidth / 2, y: innerHeight / 2, vx: 260, vy: 137 };
function bounds() {
  const side = Math.max(0, (outerWidth - innerWidth) / 2);
  return {
    x: screenX + side,
    y: screenY + Math.max(0, outerHeight - innerHeight - side),
    w: innerWidth,
    h: innerHeight,
  };
}
function send(type, data = {}) {
  channel.postMessage({ type, id, rank, ...data });
}
function pulse(type = "beat") {
  send(type, { box: bounds(), epoch, own, sim, seq });
}
function spawn() {
  epoch = String(Date.now()) + id;
  seq = 0;
  own = true;
  drag = null;
  passes = 0;
  ball = { x: innerWidth / 2, y: innerHeight / 2, vx: 260, vy: 137 };
  send("reset", { epoch });
}
function disconnect() {
  peer = null;
  sim = false;
  if (!own) spawn();
}
channel.onmessage = ({ data: m }) => {
  if (m.id === id || (peer && peer.id !== m.id)) return;
  if (m.type === "bye") {
    if (peer) disconnect();
    return;
  }
  if (m.type === "beat" || m.type === "hello") {
    const fresh = !peer;
    peer = { ...m, seen: performance.now() };
    if (fresh && m.rank < rank) {
      own = false;
      epoch = m.epoch;
      seq = m.seq;
      sim = m.sim;
      drag = null;
    }
    if (m.type === "hello" || fresh) pulse();
    return;
  }
  if (!peer) return;
  if (m.type === "sim") {
    sim = m.sim;
    return;
  }
  if (m.type === "reset") {
    epoch = m.epoch;
    seq = 0;
    own = false;
    drag = null;
    passes = 0;
    return;
  }
  if (
    m.type === "transfer" &&
    m.to === id &&
    m.epoch === epoch &&
    m.seq > seq
  ) {
    seq = m.seq;
    passes = m.passes;
    const box = bounds();
    ball = {
      x:
        m.edge === "right"
          ? r
          : m.edge === "left"
            ? box.w - r
            : m.screenX - box.x,
      y:
        m.edge === "bottom"
          ? r
          : m.edge === "top"
            ? box.h - r
            : m.screenY - box.y,
      vx: m.vx,
      vy: m.vy,
    };
    own = true;
    drag = null;
    last = performance.now();
  }
};
function portal(a, b) {
  if (!b) return null;
  const overlapX = [Math.max(a.x, b.x), Math.min(a.x + a.w, b.x + b.w)],
    overlapY = [Math.max(a.y, b.y), Math.min(a.y + a.h, b.y + b.h)];
  const options = [
    ["right", Math.abs(a.x + a.w - b.x), overlapY, a.y],
    ["left", Math.abs(b.x + b.w - a.x), overlapY, a.y],
    ["bottom", Math.abs(a.y + a.h - b.y), overlapX, a.x],
    ["top", Math.abs(b.y + b.h - a.y), overlapX, a.x],
  ];
  const found = options
    .filter(
      ([e, d, [lo, hi]]) =>
        hi - lo > 2 * r && d <= (["left", "right"].includes(e) ? 72 : 160),
    )
    .sort((a, b) => a[1] - b[1])[0];
  if (!found) return null;
  const [edge, , [lo, hi], base] = found;
  return { edge, lo: lo - base, hi: hi - base };
}
function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  pulse();
}
function handoff(edge, box) {
  own = false;
  seq++;
  passes++;
  send("transfer", {
    to: peer.id,
    edge,
    seq,
    epoch,
    passes,
    screenX: box.x + ball.x,
    screenY: box.y + ball.y,
    vx: ball.vx,
    vy: ball.vy,
  });
}
function advance(dt, box, p) {
  if (!own || drag) return;
  ball.x += dt * ball.vx;
  ball.y += dt * ball.vy;
  for (const axis of ["x", "y"]) {
    const v = "v" + axis,
      max = (axis === "x" ? box.w : box.h) - r;
    if (ball[axis] >= r && ball[axis] <= max) continue;
    const low = ball[axis] < r,
      edge = axis === "x" ? (low ? "left" : "right") : low ? "top" : "bottom",
      cross = ball[axis === "x" ? "y" : "x"];
    ball[axis] = low ? r : max;
    if (
      p?.edge === edge &&
      cross >= p.lo + r &&
      cross <= p.hi - r &&
      (low ? ball[v] < 0 : ball[v] > 0)
    ) {
      handoff(edge, box);
      return;
    }
    ball[v] = (low ? 1 : -1) * Math.abs(ball[v]);
  }
}
function line(x, y, u, v) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.stroke();
}
function frame(now) {
  const dt = Math.min(0.04, Math.max(0, (now - last) / 1000));
  last = now;
  const box = bounds(),
    { w, h } = box,
    p =
      sim && peer
        ? { edge: rank < peer.rank ? "right" : "left", lo: 0, hi: h }
        : portal(box, peer?.box);
  advance(dt, box, p);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.strokeStyle = "#274864";
  ctx.lineWidth = 1;
  for (let i = 0; i < w; i += 48) line(i, 0, i, h);
  for (let i = 0; i < h; i += 48) line(0, i, w, i);
  ctx.strokeStyle = "#42617b";
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.21, 0, 7);
  ctx.stroke();
  ctx.font = "bold " + Math.min(w, h) * 0.16 + "px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#31516c";
  ctx.fillText(String(passes).padStart(2, "0"), w / 2, h / 2);
  if (p) {
    ctx.shadowBlur = 28;
    ctx.strokeStyle = ctx.shadowColor = "#5cffe5";
    ctx.lineWidth = 10;
    const x = p.edge === "right" ? w - 8 : 8,
      y = p.edge === "bottom" ? h - 8 : 8;
    if (["left", "right"].includes(p.edge)) line(x, p.lo, x, p.hi);
    else line(p.lo, y, p.hi, y);
  }
  if (own) {
    ctx.shadowBlur = 20;
    ctx.fillStyle = ctx.shadowColor = "#ffb94d";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r, 0, 7);
    ctx.fill();
    if (drag) {
      ctx.strokeStyle = "#fff4c9";
      ctx.lineWidth = 3;
      line(ball.x, ball.y, drag.x, drag.y);
    }
  }
  ctx.restore();
  const status = peer
    ? sim
      ? "Simulated tabs"
      : p
        ? "Connected"
        : "Peer found · align windows"
    : "Solo court";
  if ($("status").textContent !== status) $("status").textContent = status;
  $("stats").textContent =
    "Court " +
    id.slice(0, 4) +
    " · " +
    (own ? "Ball here" : "Ball with peer") +
    " · " +
    (p?.edge || "solid walls");
  $("pair").disabled = !peer;
  $("pair").textContent = sim
    ? "Use window positions"
    : "Simulate adjacent tabs";
  requestAnimationFrame(frame);
}
canvas.onpointerdown = (e) => {
  if (!own || drag) return;
  canvas.setPointerCapture(e.pointerId);
  ball.x = e.clientX;
  ball.y = e.clientY;
  drag = { x: ball.x, y: ball.y };
};
canvas.onpointermove = (e) => {
  if (drag) {
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
};
canvas.onpointerup = (e) => {
  if (!drag) return;
  const dx = e.clientX - ball.x,
    dy = e.clientY - ball.y,
    f = Math.min(4, 1200 / Math.max(1, Math.hypot(dx, dy)));
  ball.vx = dx * f || (!dy ? 300 : 0);
  ball.vy = dy * f;
  drag = null;
};
canvas.onpointercancel = () => (drag = null);
$("open").onclick = () =>
  window.open(location.href, "_blank", "popup,width=650,height=640");
$("reset").onclick = spawn;
$("pair").onclick = () => {
  sim = !sim;
  send("sim", { sim });
};
function connect() {
  pulse("hello");
  beat = setInterval(() => {
    if (peer && performance.now() - peer.seen > 1450) disconnect();
    pulse();
  }, 200);
}
window.onresize = resize;
window.onpagehide = () => {
  clearInterval(beat);
  send("bye");
  channel.close();
};
window.onpageshow = (e) => {
  if (e.persisted) location.reload();
};
canvas.width = innerWidth;
canvas.height = innerHeight;
connect();
requestAnimationFrame(frame);
