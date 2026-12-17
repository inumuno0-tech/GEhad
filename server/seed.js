import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { split } from "./ledger.js";
const db = new PrismaClient();
const catalog = {
  餐飲: { 雞腿便當: 110, 披薩: 450 },
  飲料: { 珍珠奶茶: 65, 美式咖啡: 50 },
  文具用品: { 海報紙: 30, 麥克筆: 25 },
  交通: { 計程車: 300, 高鐵票: 700 },
  住宿: { 雙人房: 2000, 青旅: 800 },
  娛樂: { 電影票: 300, 桌遊: 150 },
  日用品: { 衛生紙: 120, 洗衣精: 180 },
  其他: { 生日蛋糕: 880, 禮物: 500 },
};
try {
  await db.$transaction(async (t) => {
    for (const [name, items] of Object.entries(catalog))
      await t.category.upsert({
        where: { name },
        update: {},
        create: {
          name,
          items: {
            create: Object.entries(items).map(([name, price]) => ({
              name,
              price,
            })),
          },
        },
      });
    for (const [id, name, bills] of [
      [
        "party",
        "週五慶生會",
        [
          ["其他", "生日蛋糕", 880],
          ["餐飲", "披薩", 450],
          ["飲料", "珍珠奶茶", 195],
        ],
      ],
      [
        "trip",
        "墾丁三天兩夜",
        [
          ["住宿", "海景民宿", 4800],
          ["交通", "計程車", 420],
        ],
      ],
    ]) {
      if (await t.group.findUnique({ where: { id } })) continue;
      const g = await t.group.create({
        data: {
          id,
          name,
          demo: true,
          code: "DEMO",
          members: {
            create: ["小明", "小美", "阿哲", "安安"].map((name) => ({ name })),
          },
        },
        include: { members: true },
      });
      const ids = g.members.map((m) => m.id);
      for (const [i, [category, name, total]] of bills.entries()) {
        const data = {
          groupId: id,
          category,
          name,
          total,
          qty: category === "飲料" ? 3 : 1,
          payer: ids[i],
          mode: "平均",
        };
        const weights = Object.fromEntries(
          ids.slice(0, i === 2 ? 3 : 4).map((id) => [id, 1]),
        );
        await t.expense.create({
          data: {
            ...data,
            shares: { create: split({ ...data, weights }, ids) },
          },
        });
      }
    }
  });
} finally {
  await db.$disconnect();
}
