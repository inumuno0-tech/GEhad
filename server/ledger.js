export function check(ok, msg = "資料有誤") {
  if (!ok) throw Object.assign(new Error(msg), { status: 400 });
}
export const valid = (n) => Number.isInteger(n) && n > 0 && n <= 10000000;
export function split({ total, payer, mode, weights }, ids) {
  const rows = Object.entries(weights || {});
  check(
    valid(total) &&
      ids.includes(payer) &&
      rows.length &&
      rows.every(([id, w]) => ids.includes(id) && valid(w)),
    "請確認付款人、分攤者與正整數金額",
  );
  check(["平均", "金額", "份數"].includes(mode));
  const sum = rows.reduce((s, [, w]) => s + w, 0);
  if (mode === "金額") check(sum === total, "指定金額合計必須等於總額");
  const shares = rows.map(([memberId, weight]) => ({
    memberId,
    weight,
    amount:
      mode === "平均"
        ? Math.floor(total / rows.length)
        : Math.floor((total * weight) / sum),
  }));
  const rest = total - shares.reduce((s, r) => s + r.amount, 0);
  const p = shares.find((r) => r.memberId === payer);
  if (p) p.amount += rest;
  else if (rest) shares.push({ memberId: payer, weight: 0, amount: rest });
  return shares;
}
export function settle({ members, expenses, payments }) {
  const net = Object.fromEntries(members.map((m) => [m.id, 0]));
  for (const e of expenses) {
    net[e.payer] += e.total;
    for (const r of e.shares) net[r.memberId] -= r.amount;
  }
  for (const p of payments) {
    net[p.from] += p.amount;
    net[p.to] -= p.amount;
  }
  const ids = Object.keys(net)
    .filter((i) => net[i])
    .sort();
  check(ids.length <= 16);
  // Maximize zero-sum blocks in a permutation. Each connected block needs size - 1 edges.
  const size = 1 << ids.length,
    dp = new Uint8Array(size),
    last = new Uint8Array(size),
    sums = new Float64Array(size);
  for (let mask = 1; mask < size; mask++) {
    for (let bits = mask; bits; bits &= bits - 1) {
      const bit = bits & -bits,
        i = 31 - Math.clz32(bit),
        prev = mask ^ bit;
      if (dp[prev] >= dp[mask]) {
        last[mask] = i;
        dp[mask] = dp[prev];
      }
      sums[mask] = sums[prev] + net[ids[i]];
    }
    if (!sums[mask]) dp[mask]++;
  }
  const moves = [],
    left = { ...net },
    a = [],
    b = [];
  for (let mask = size - 1; mask;) {
    const i = last[mask],
      id = ids[i];
    mask ^= 1 << i;
    (left[id] < 0 ? a : b).push(id);
    if (!sums[mask])
      while (a.length) {
        const from = a.at(-1),
          to = b.at(-1),
          amount = Math.min(-left[from], left[to]);
        moves.push({ from, to, amount });
        if (!(left[from] += amount)) a.pop();
        if (!(left[to] -= amount)) b.pop();
      }
  }
  return { net, moves };
}
