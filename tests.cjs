const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const code = fs.readFileSync("app.js", "utf8"),
  messages = [];
function court(x, y, rank) {
  const ctx = {
    crypto: { randomUUID: () => rank },
    Date: { now: () => 1 },
    performance: { now: () => 0 },
    document: {
      querySelector: () => ({ getContext: () => ({}) }),
      getElementById: () => ({}),
    },
    screenX: x,
    screenY: y,
    innerWidth: 600,
    innerHeight: 500,
    outerWidth: 610,
    outerHeight: 580,
    window: {},
    BroadcastChannel: class {
      postMessage(m) {
        messages.push(m);
      }
    },
    requestAnimationFrame() {},
    setInterval() {},
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return (s) => vm.runInContext(s, ctx);
}
let a = court(0, 0, "a"),
  b = court(610, 45, "b");
function deliver(fn, m) {
  fn("channel.onmessage({data:" + JSON.stringify(m) + "})");
}
let [m1, m2] = messages;
deliver(a, m2);
deliver(b, m1);
messages.length = 0;
a(
  "ball={x:583,y:200,vx:300,vy:40};advance(.01,bounds(),portal(bounds(),peer.box));advance(.01,bounds(),portal(bounds(),peer.box))",
);
assert.equal(messages.length, 1);
assert.equal(a("own"), false);
deliver(b, messages[0]);
assert.equal(b("own"), true);
assert.ok(Math.abs(b("ball.y") - 155.4) < 1e-8);
assert.equal(b("ball.vx"), 300);
assert.equal(b("ball.vy"), 40);
b("ball.y=240");
deliver(b, messages[0]);
assert.equal(b("ball.y"), 240);
assert.equal(a("portal(bounds(),{x:5,y:655,w:600,h:500}).edge"), "bottom");
assert.equal(a("portal(bounds(),{x:900,y:655,w:600,h:500})"), null);
console.log(
  "PASS stagger, velocity, single transfer, duplicate rejection, vertical and separated edges",
);
