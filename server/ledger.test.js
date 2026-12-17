import test from "node:test";
import assert from "node:assert/strict";
import { split, settle } from "./ledger.js";
const ids = [..."abcd"],
  members = ids.map((id) => ({ id }));
function bill(payer, total, weights, mode = "平均") {
  return { payer, total, shares: split({ payer, total, weights, mode }, ids) };
}
const run = (expenses, payments = []) =>
  settle({ members, expenses, payments });
test("交叉分帳與最少筆數", () => {
  const r = run([
    bill("a", 60, { b: 1 }),
    bill("c", 40, { d: 1 }),
    bill("b", 10, { d: 1 }),
    bill("d", 10, { b: 1 }),
  ]);
  assert.deepEqual(r.net, { a: 60, b: -60, c: 40, d: -40 });
  assert.equal(r.moves.length, 2);
});
test("部分分攤與尾數", () =>
  assert.deepEqual(run([bill("a", 11, { b: 1, c: 1 })]).net, {
    a: 10,
    b: -5,
    c: -5,
    d: 0,
  }));
test("份數尾數", () =>
  assert.deepEqual(run([bill("a", 11, { a: 1, b: 2 }, "份數")]).net, {
    a: 7,
    b: -7,
    c: 0,
    d: 0,
  }));
test("金額驗證", () => assert.throws(() => bill("a", 10, { c: 3 }, "金額")));
test("部分還款", () =>
  assert.deepEqual(
    run([bill("a", 50, { b: 1 })], [{ from: "b", to: "a", amount: 20 }]).moves,
    [{ from: "b", to: "a", amount: 30 }],
  ));
