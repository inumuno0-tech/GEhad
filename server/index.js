import "dotenv/config";
import express from "express";
import multer from "multer";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { check, split, settle, valid } from "./ledger.js";
import { generate } from "./ai.js";
const db = new PrismaClient(),
  app = express(),
  api = express.Router();
app.use(express.json());
app.use("/api", api);
const clean = (s) => {
  check(
    typeof s === "string" && s.trim() && s.length <= 100,
    "請填寫名稱，最多 100 字",
  );
  return s.trim();
};
const include = {
  members: {
    select: { id: true, name: true, badges: true },
    orderBy: { id: "asc" },
  },
  expenses: { include: { shares: true }, orderBy: { created: "desc" } },
  payments: { orderBy: { created: "desc" } },
  history: { orderBy: { created: "desc" } },
};
const serial = { isolationLevel: "Serializable" };
api.get("/init", async (q, r) =>
  r.json({
    categories: await db.category.findMany({ include: { items: true } }),
    demos: await db.group.findMany({
      where: { demo: true },
      select: { id: true, name: true, code: true },
    }),
    ai: !!process.env.AI_API_KEY,
  }),
);
api.post("/groups", async ({ body: b }, r) => {
  const names = [clean(b.nick), ...(b.names || []).map(clean)];
  check(
    names.length <= 16 && new Set(names).size === names.length,
    "最多 16 人且暱稱須不同",
  );
  const g = await db.group.create({
    data: {
      name: clean(b.name),
      code: randomBytes(5).toString("hex"),
      members: { create: names.map((name) => ({ name })) },
    },
    include: { members: true },
  });
  r.json({
    id: g.id,
    name: g.name,
    token: g.members.find((m) => m.name === names[0]).token,
  });
});
api.post("/join", async ({ body: b }, r) =>
  r.json(
    await db.$transaction(async (t) => {
      const g = await t.group.findUnique({
        where: { id: clean(b.id) },
        include: { members: true },
      });
      check(g && g.code === b.code, "連結或邀請碼錯誤");
      const name = g.demo ? g.members[0].name : clean(b.nick);
      let m = g.members.find((m) => m.name === name);
      if (!m) {
        check(g.members.length < 16, "群組已滿");
        m = await t.member.create({ data: { name, groupId: g.id } });
      }
      return { id: g.id, name: g.name, token: m.token };
    }, serial),
  ),
);
api.use(async (q, r, next) => {
  const m = await db.member.findUnique({
    where: { token: q.get("Authorization") || "" },
  });
  check(m, "請重新加入群組");
  q.user = m;
  next();
});
api.get("/group", async ({ user: m }, r) => {
  const g = await db.group.findUnique({ where: { id: m.groupId }, include });
  const counts = g.members.map(
    (m) => g.expenses.filter((e) => e.payer === m.id).length,
  );
  g.members.forEach((m, i) => {
    if (counts[i] && counts[i] === Math.max(...counts))
      m.badges.push({ name: "墊錢天使" });
  });
  r.json({ ...g, ...settle(g), me: m.id });
});
api.post(
  "/ai",
  multer({ limits: { fileSize: 5000000 } }).single("receipt"),
  async (q, r) => {
    check(
      q.file
        ? /^image\/(png|jpeg|webp)$/.test(q.file.mimetype)
        : ["幽默", "正經", "可愛"].includes(q.body?.tone),
      "請選 JPEG、PNG 或 WebP",
    );
    r.json(await generate(q.file, q.body?.tone));
  },
);
api.route("/expenses{/:id}").post(write).put(write).delete(write);
api.post("/payments", write);
async function write({ body: b, user: m, method, params: { id }, path }, r) {
  const groupId = m.groupId;
  r.json(
    await db.$transaction(async (t) => {
      const g = await t.group.findUnique({ where: { id: groupId }, include });
      if (path === "/payments") {
        const { from, to, amount } = b;
        const move = settle(g).moves.find(
          (x) => x.from === from && x.to === to,
        );
        check(
          move && valid(amount) && amount <= move.amount,
          "金額超過欠款或結算已變動，請重新整理",
        );
        const p = await t.repayment.create({
          data: { groupId, from, to, amount },
        });
        g.payments.push(p);
        const badges = [];
        const since = Math.min(
          ...g.expenses
            .filter((e) =>
              e.shares.some((s) => s.memberId === from && s.amount),
            )
            .map((e) => +e.created),
        );
        if (Date.now() - since <= 86400000 && settle(g).net[from] === 0)
          badges.push("秒還達人");
        if (!settle(g).moves.length) badges.push("結清王");
        for (const name of badges)
          await t.badge.upsert({
            where: { memberId_name: { memberId: from, name } },
            create: { memberId: from, name },
            update: {},
          });
        return {
          message:
            amount === move.amount
              ? "此筆已結清"
              : "此筆還差 $" + (move.amount - amount),
        };
      }
      check(method === "POST" ? !id : !!id);
      const old = g.expenses.find((e) => e.id === id);
      if (id)
        check(
          old && old.updated.toISOString() === b.updated,
          "帳目已異動，請重新整理",
        );
      if (method === "DELETE") await t.expense.delete({ where: { id } });
      else {
        const { qty, total, payer, category, mode } = b;
        check(valid(qty) && typeof category === "string");
        const shares = split(
          b,
          g.members.map((m) => m.id),
        );
        const data = {
          name: clean(b.name),
          qty,
          total,
          payer,
          category,
          mode,
          shares: { create: shares },
        };
        if (id)
          await t.expense.update({
            where: { id },
            data: { ...data, shares: { deleteMany: {}, create: shares } },
          });
        else await t.expense.create({ data: { ...data, groupId } });
      }
      await t.change.create({
        data: {
          groupId,
          actor: m.name,
          action: method,
          snapshot: JSON.parse(JSON.stringify(old || { name: b.name })),
        },
      });
      return { message: "帳本已更新" };
    }, serial),
  );
}
api.use((err, q, r, next) =>
  r
    .status(400)
    .json({
      error:
        err.status === 400
          ? err.message
          : err instanceof multer.MulterError
            ? "圖片限 5 MB"
            : "操作失敗，請重新整理後重試",
    }),
);
app.use(express.static("client/dist"));
app.listen(process.env.PORT || 3000);
