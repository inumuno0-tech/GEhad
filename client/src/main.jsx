import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Users,
  PlusCircle,
  ArrowRightLeft,
  User,
  Moon,
  Sun,
  Camera,
  Share2,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { download } from "./cards";
import "./style.css";
if (import.meta.env.PROD) navigator.serviceWorker?.register("/sw.js");
const L = localStorage,
  invite = new URLSearchParams(location.search).get("join");
const money = (n) => "$" + n.toLocaleString("zh-TW");
const icons = {
  餐飲: "🍕",
  飲料: "🧋",
  交通: "🚕",
  住宿: "🏠",
  娛樂: "🎬",
  文具用品: "✏️",
  日用品: "🧻",
  其他: "🎂",
};
let flash, timer;
window.onunhandledrejection = (e) => flash(e.reason.message);
async function api(path, data, method = data ? "POST" : "GET") {
  const file = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      Authorization: L.token || "",
      ...(data && !file ? { "Content-Type": "application/json" } : {}),
    },
    body: file ? data : JSON.stringify(data),
  });
  const j = await res.json();
  if (!res.ok) throw Error(j.error || "操作失敗");
  return j;
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    flash("已複製！");
  } catch {
    prompt("複製以下內容", text);
  }
}
function App() {
  const [info, I] = state(),
    [g, G] = state(),
    [page, P] = state(invite ? "加入" : "群組"),
    [edit, E] = state(),
    [dark, D] = state(L.theme === "dark"),
    [toast, T] = state(""),
    [win, W] = state(false);
  const saved = JSON.parse(L.saved || "[]");
  flash = (s) => {
    T(s);
    clearTimeout(timer);
    timer = setTimeout(() => T(""), 3200);
  };
  async function open(s) {
    L.token = s.token;
    L.saved = JSON.stringify([s, ...saved.filter((x) => x.id !== s.id)]);
    history.replaceState(null, "", "/");
    G(await api("group"));
    P("群組");
  }
  useEffect(() => {
    api("init").then(async (i) => {
      I(i);
      if (!invite) {
        if (L.token) G(await api("group"));
        else if (i.demos.length) await open(await api("join", i.demos[0]));
      }
    });
  }, []);
  useEffect(() => {
    if (!g || !["群組", "結算", "我的"].includes(page)) return;
    let active = true;
    const t = setInterval(async () => {
      const next = await api("group");
      if (active && next.id === g.id) G(next);
    }, 10000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [g?.id, page]);
  async function save(...args) {
    const result = await api(...args);
    const next = await api("group");
    if (g.moves.length && !next.moves.length) {
      W(true);
      setTimeout(() => W(false), 2600);
    }
    G(next);
    flash(result.message);
    P(args[0] === "payments" ? "結算" : "群組");
  }
  const name = (id) => g.members.find((m) => m.id === id)?.name;
  const total = g?.moves.reduce((s, x) => s + x.amount, 0);
  function go(p) {
    E(null);
    P(p);
  }
  return (
    <div className={dark ? "dark" : ""}>
      <main>
        <header>
          <button onClick={() => go("群組")} className="brand">
            <img width="39" src="/icon.svg" />
            債見
          </button>
          <small className="grow">帳清了，才能說再見</small>
          <button
            aria-label="切換色彩"
            onClick={() => {
              L.theme = dark ? "light" : "dark";
              D(!dark);
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        {g && (
          <>
            <section className="hero">
              <div className="flex justify-between">
                <button onClick={() => P("切換")}>{g.name} ▾</button>
                <button
                  onClick={() =>
                    copy(
                      location.origin + "/?join=" + g.id + "\n邀請碼 " + g.code,
                    )
                  }
                >
                  <Share2 size={16} /> 邀請
                </button>
              </div>
              <small>群組未結清總額 · TWD</small>
              <strong>{money(total)}</strong>
              <button onClick={() => P("結算")}>
                {total
                  ? "還有 " + g.moves.length + " 筆就結清"
                  : "債見！全部結清"}{" "}
                <ChevronRight size={16} />
              </button>
              <img src="/icon.svg" />
            </section>
          </>
        )}
        {page === "群組" && g && (
          <>
            <div className="row">
              <h2>活動帳本</h2>
              <button className="primary" onClick={() => go("記帳")}>
                ＋ 記一筆
              </button>
            </div>
            <div className="panel">
              <div className="row">
                <small>
                  {g.expenses.length} 筆支出 · {g.members.length} 人
                </small>
                <b>共 {money(g.expenses.reduce((s, e) => s + e.total, 0))}</b>
              </div>
              {g.expenses.map((e) => (
                <button
                  className="entry"
                  key={e.id}
                  onClick={() => {
                    E(e);
                    P("記帳");
                  }}
                >
                  <i>{icons[e.category]}</i>
                  <span className="grow text-left">
                    {e.name} × {e.qty}
                    <small>
                      {name(e.payer)} 先付 ·{" "}
                      {e.shares.filter((s) => s.weight).length} 人分攤 ·{" "}
                      {new Date(e.created).toLocaleDateString()}
                    </small>
                  </span>
                  {money(e.total)}
                  <ChevronRight size={16} />
                </button>
              ))}
              {!g.expenses.length && "還沒有支出，來記第一筆吧！"}
            </div>
            <div className="row">
              <button onClick={() => P("切換")}>所有群組</button>
              <button onClick={() => P("建立")}>＋ 建立群組</button>
              <button onClick={() => P("加入")}>加入群組</button>
            </div>
            <details>
              <summary>修改紀錄</summary>
              {g.history.map((h) => (
                <details key={h.id}>
                  <summary>
                    {new Date(h.created).toLocaleString()} · {h.actor}{" "}
                    {{ POST: "新增", DELETE: "刪除", PUT: "編輯" }[h.action]}{" "}
                    {h.snapshot.name}
                  </summary>
                  {h.snapshot.total && (
                    <p>
                      原帳目 {h.snapshot.category} × {h.snapshot.qty} ·{" "}
                      {name(h.snapshot.payer)} 付 {money(h.snapshot.total)} ·{" "}
                      {h.snapshot.mode}分攤{" "}
                      {h.snapshot.shares
                        .map((s) => name(s.memberId) + money(s.amount))
                        .join("、")}
                    </p>
                  )}
                </details>
              ))}
            </details>
          </>
        )}
        {info && (page === "切換" || (!g && page === "群組")) && (
          <div className="panel">
            <h2>我的群組</h2>
            {saved.map((s) => (
              <button className="entry" key={s.id} onClick={() => open(s)}>
                {s.name}
              </button>
            ))}
            {info.demos.map((d) => (
              <button
                className="entry"
                key={d.id}
                onClick={async () => open(await api("join", d))}
              >
                示範 · {d.name}
              </button>
            ))}
            <div className="row">
              <button onClick={() => P("建立")}>建立群組</button>
              <button onClick={() => P("加入")}>加入群組</button>
            </div>
          </div>
        )}
        {["建立", "加入"].includes(page) && (
          <form
            key={page}
            className="panel"
            onSubmit={async (e) => {
              e.preventDefault();
              const b = Object.fromEntries(new FormData(e.target));
              if (b.id?.includes("?"))
                b.id = new URL(b.id).searchParams.get("join");
              if (b.names !== undefined)
                b.names = b.names
                  .split(/[,，、]/)
                  .map((x) => x.trim())
                  .filter(Boolean);
              await open(await api(page === "建立" ? "groups" : "join", b));
            }}
          >
            <h2>{page}群組</h2>
            {page === "建立" ? (
              <>
                <input required name="name" placeholder="活動名稱" />
                <input
                  name="names"
                  placeholder="其他成員，以逗號分隔（選填）"
                />
              </>
            ) : (
              <>
                <input
                  required
                  name="id"
                  placeholder="邀請連結"
                  defaultValue={invite || ""}
                />
                <input required name="code" placeholder="邀請碼" />
              </>
            )}
            <input required name="nick" placeholder="你的暱稱" />
            <small>同名會沿用該身分。請只與信任的朋友分享邀請碼。</small>
            <button className="primary">{page}群組</button>
          </form>
        )}
        {page === "記帳" && g && (
          <Editor key={edit?.id || g.id} {...{ g, info, edit, save }} />
        )}
        {page === "結算" && g && <Settlement {...{ g, name, save }} />}
        {page === "我的" && g && (
          <div className="panel">
            <h2>信用徽章</h2>
            {g.members.map((m) => (
              <p key={m.id}>
                {m.name}
                {m.id === g.me ? "（我）" : ""}　
                {m.badges.map((b) => "🏅" + b.name).join(" ") || "尚未解鎖"}
              </p>
            ))}
            <button onClick={() => P("切換")}>切換群組 →</button>
          </div>
        )}
        {g && (
          <nav>
            {[Users, PlusCircle, ArrowRightLeft, User].map((Icon, i) => {
              const p = ["群組", "記帳", "結算", "我的"][i];
              return (
                <button
                  key={p}
                  className={page === p ? "active" : ""}
                  onClick={() => (page === p && i === 0 ? P("切換") : go(p))}
                >
                  <Icon />
                  {p}
                </button>
              );
            })}
          </nav>
        )}
        {toast && <aside role="status">{toast}</aside>}
        {win && <aside className="win">🎉 債見！</aside>}
      </main>
    </div>
  );
}
function Editor({ g, info, edit, save }) {
  const [f, F] = state(
    edit
      ? {
          ...edit,
          weights: Object.fromEntries(
            edit.shares
              .filter((s) => s.weight)
              .map((s) => [s.memberId, s.weight]),
          ),
        }
      : {
          category: "餐飲",
          name: "",
          qty: 1,
          total: "",
          payer: g.me,
          mode: "平均",
          weights: Object.fromEntries(g.members.map((m) => [m.id, 1])),
        },
  );
  const set = (o) => F((v) => ({ ...v, ...o }));
  const [busy, B] = state(false);
  async function scan(e) {
    const file = e.target.files[0];
    if (!file) return;
    const d = new FormData();
    d.append("receipt", file);
    B(true);
    try {
      const v = await api("ai", d);
      set({
        name: v.store + " · " + v.name,
        total: +v.total,
        qty: +v.qty,
        price: null,
      });
      flash((v.mock ? "示範資料" : "辨識完成") + "，請核對品項和金額");
    } finally {
      B(false);
    }
  }
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        B(true);
        try {
          await save(
            "expenses" + (edit ? "/" + edit.id : ""),
            f,
            edit ? "PUT" : "POST",
          );
        } finally {
          B(false);
        }
      }}
    >
      <div className="row">
        <h2>{edit ? "編輯帳目" : "記一筆"}</h2>
        <label className="chip cursor-pointer">
          <Camera size={18} /> {busy ? "處理中…" : "收據辨識"}
          <input
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={scan}
          />
        </label>
      </div>
      <small>
        {info.ai ? "上傳會傳送給 AI 服務辨識" : "示範辨識會帶入模擬資料"} · 限 5
        MB
      </small>
      <div className="flex flex-wrap gap-2">
        {info.categories.map((c) => (
          <button
            type="button"
            className={f.category === c.name ? "active" : "chip"}
            key={c.name}
            onClick={() => set({ category: c.name, price: null })}
          >
            {icons[c.name]} {c.name}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {info.categories
          .find((c) => c.name === f.category)
          .items.map((i) => (
            <button
              type="button"
              key={i.name}
              onClick={() =>
                set({ name: i.name, price: i.price, total: i.price * f.qty })
              }
            >
              ＋{i.name} ${i.price}
            </button>
          ))}
      </div>
      <input
        required
        placeholder="品項名稱"
        value={f.name}
        onChange={(e) => set({ name: e.target.value, price: null })}
      />
      <div className="grid grid-cols-2 gap-3">
        <label>
          數量
          <input
            required
            type="number"
            min="1"
            value={f.qty}
            onChange={(e) =>
              set({
                qty: +e.target.value,
                total: f.price ? f.price * e.target.value : f.total,
              })
            }
          />
        </label>
        <label>
          總額 NT$
          <input
            required
            type="number"
            min="1"
            value={f.total}
            onChange={(e) => set({ total: +e.target.value, price: null })}
          />
        </label>
      </div>
      <label>
        誰先付？
        <select
          value={f.payer}
          onChange={(e) => set({ payer: e.target.value })}
        >
          {g.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <div className="row">
        {["平均", "金額", "份數"].map((mode) => (
          <button
            type="button"
            key={mode}
            className={mode === f.mode ? "active" : ""}
            onClick={() => set({ mode })}
          >
            {mode}分攤
          </button>
        ))}
      </div>
      {g.members.map(({ id, name }) => (
        <div className="row" key={id}>
          <label>
            <input
              type="checkbox"
              checked={id in f.weights}
              onChange={() => {
                const weights = { ...f.weights };
                if (id in weights) delete weights[id];
                else weights[id] = 1;
                set({ weights });
              }}
            />{" "}
            {name}
          </label>
          {f.mode !== "平均" && id in f.weights && (
            <input
              className="max-w-32"
              type="number"
              min="1"
              required
              value={f.weights[id]}
              onChange={(e) =>
                set({ weights: { ...f.weights, [id]: +e.target.value } })
              }
            />
          )}
        </div>
      ))}
      <small>平均與份數分攤的尾數由付款人吸收</small>
      <button disabled={busy} className="primary">
        儲存帳目
      </button>
      {edit && (
        <button
          type="button"
          onClick={() =>
            confirm("確定刪除？") &&
            save("expenses/" + edit.id, { updated: edit.updated }, "DELETE")
          }
        >
          <Trash2 size={16} />
          刪除帳目
        </button>
      )}
    </form>
  );
}
function Settlement({ g, name, save }) {
  const [tone, S] = state("可愛"),
    [note, N] = state("");
  const line = (p) => name(p.from) + " → " + name(p.to) + " " + money(p.amount);
  const lines = g.moves.length ? g.moves.map(line) : ["全部結清！"];
  const title = g.name + "結算";
  return (
    <>
      <div className="panel">
        <h2>轉帳清單</h2>
        {g.moves.map((p) => (
          <form
            className="row flex-wrap"
            key={line(p)}
            onSubmit={(e) => {
              e.preventDefault();
              save("payments", {
                ...p,
                amount: +e.target.elements.amount.value,
              });
            }}
          >
            <b>{line(p)}</b>
            <input
              aria-label="還款金額"
              className="max-w-28"
              type="number"
              min="1"
              required
              name="amount"
              defaultValue={p.amount}
            />
            <button className="primary">已還款</button>
          </form>
        ))}
        <small>
          {g.moves.length ? "修改金額即可記錄部分還款" : "全部結清！"}
        </small>
        <div className="row">
          <button onClick={() => download(title, lines)}>下載結算圖卡</button>
          <button onClick={() => copy(title + "：\n" + lines.join("\n"))}>
            複製結算文字
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>每人淨額</h2>
        {g.members.map((m) => (
          <div className="row" key={m.id}>
            {m.name}
            <b>
              {g.net[m.id]
                ? (g.net[m.id] > 0 ? "應收 " : "應付 ") +
                  money(Math.abs(g.net[m.id]))
                : "已平衡"}
            </b>
          </div>
        ))}
      </div>
      {!!g.moves.length && (
        <div className="panel">
          <h2>溫柔催款貼圖</h2>
          <div className="row">
            {["可愛", "幽默", "正經"].map((t) => (
              <button
                className={t === tone ? "active" : ""}
                key={t}
                onClick={() => {
                  S(t);
                  N("");
                }}
              >
                {t}
              </button>
            ))}
            <button onClick={async () => N((await api("ai", { tone })).text)}>
              生成
            </button>
          </div>
          {note && (
            <>
              <h2>{note}</h2>
              <div className="row">
                <button onClick={() => download(g.name, [note, ...lines])}>
                  下載貼圖
                </button>
                <button onClick={() => copy([note, ...lines].join("\n"))}>
                  複製提醒
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <div className="panel">
        <h2>還款紀錄</h2>
        {g.payments.map((p) => (
          <p key={p.id}>
            {line(p)} <small>{new Date(p.created).toLocaleString()}</small>
          </p>
        ))}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
