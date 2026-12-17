# 債見 — 帳清了，才能說再見

React 18、Vite、Tailwind CSS、Lucide、Express、Multer、Prisma、PostgreSQL。以整數新台幣記帳，適合最多 16 人的熟人群組。

## 本機啟動

準備 Node.js 22.22、npm、可連線的 PostgreSQL 和一個空資料庫 zaijian。若已安裝 Docker，可用以下指令建立本機開發資料庫。

```sh
docker run --name zaijian-dev -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=zaijian -p 127.0.0.1:5432:5432 -d postgres:16
cp .env.example .env
npm install
npm run dev
```

Windows PowerShell 可用 `Copy-Item .env.example .env`。若使用自己的資料庫，先修改 .env 的 DATABASE_URL。從根目錄執行，dev 自動產生 Prisma Client、執行 migration、植入缺少的示範群組，並啟動 API 3000 與 Vite 5173。開啟 http://localhost:5173 。第一次會顯示週五慶生會，按群組名稱可切換墾丁行程。

- `npm test` 執行結算測試，`npm run check` 檢查伺服器語法。
- 正式環境依序執行 `npm ci`、`npm run build`、`npm run db`、`npm start`，由 Express 提供 client/dist。使用 HTTPS 或 localhost 安裝 PWA。靜態資源可快取，帳務讀寫需要連線。
- client/src/main.jsx 負責群組、記帳、結算與個人頁。cards.js 產生 PNG。server/index.js 提供 /api 下的 init、groups、join、group、expenses、payments、ai。server/prisma 放置模型與遷移，seed.js 提供 8 類商品及範例。
- 先建立群組，填入自己的暱稱和其他成員，再用「邀請」複製連結與邀請碼。朋友輸入既有暱稱即可沿用身分。選帳本中的支出可編輯或刪除，修改紀錄保留原值。結算時可改小金額，確認收到錢後按「已還款」。系統只記錄還款，不移動資金。
- server/ledger.js 以付款減分攤，再加已還、減已收計算淨額。平均及按份數先無條件捨去，付款人吸收餘數。指定金額須剛好相符。子集合動態規劃最大化互不重疊的零和區塊，每一區塊 k 人至少需 k−1 次轉帳，區塊內配對即可達成下界。時間 O(n·2^n)。部分還款後重新最佳化，對象可能變動。
- 墊錢天使依現有付款筆數排名，結清王給完成最後一筆的還款人。秒還達人以該成員最早參與分攤的現存帳目起算，24 小時內還至淨額為零可獲得。

## GitHub

在 GitHub 建立空白儲存庫，避免先加入 README。從專案根目錄執行以下指令。已有 Git 與 origin 時跳過初始化和新增遠端。

```sh
git init -b main
git remote add origin https://github.com/inumuno0-tech/GEhad.git
git add .
git status
git commit -m "建立債見分帳 PWA"
git push -u origin main
```

依 Git Credential Manager 提示登入具備寫入儲存庫與工作流程權限的帳號。打開 Actions → CI，確認 build、語法、單元測試和 PostgreSQL 遷移都通過。

## Render Blueprint

1. 登入 [Render](https://dashboard.render.com/)，選 New → Blueprint，連接 GitHub 並授權 GEhad。
2. 選擇 main 分支與根目錄 render.yaml，確認 Web Service 與 PostgreSQL 的名稱、區域、方案與預估費用，套用 Blueprint。
3. DATABASE_URL 自動由資料庫注入。Build 安裝依賴並編譯。Start 執行遷移與 seed 後啟動服務。重啟不會重設範例帳本。
4. 在 Logs 確認服務上線，開啟服務網址及 /api/init 確認可讀到類別和兩組示範。手機可用瀏覽器的「加入主畫面」。
5. 預設採免費展示方案。免費資料庫有到期限制，正式保存前先備份並升級。參閱 [方案限制](https://render.com/docs/free) 與 [Blueprint 規格](https://render.com/docs/blueprint-spec)。

## 隱私與 AI

未設定金鑰或上游失敗時使用示範收據及內建文案。可在服務 Environment 設 AI_API_KEY，AI_PROVIDER 選 openai 或 gemini。收據會傳送至所選供應商，請遮住敏感資訊並核對合併後的品項及總額。金鑰僅存於後端，勿提交 .env。

示範帳本公開共用。一般群組以邀請碼為信任邊界，持碼者可選任一暱稱並更改全組帳目。瀏覽器 localStorage 保留身分，請勿使用共用裝置。此版本沒有身分驗證或 AI 用量限制，公開開啟付費 AI 前請加入存取控制及額度限制。
