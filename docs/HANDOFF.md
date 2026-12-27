# sg-singpost-size 專案交接

## 專案定位與地區標記
- **產品名稱**：SingPost Size & Rate Calc（中文：新加坡邮政尺寸与邮资试算 / 新加坡郵政尺寸與郵資試算）
- **Slug / 預期 Repo**：`sg-singpost-size` / `peterkuo/sg-singpost-size`
- **地區分類**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 地區代碼：**`SG`**（`data-region="SG"`）。
- **語系政策**：產品內文 UI 支援 `[en, zh-CN]`（`zh-SG`、`zh-Hans` 映射 `zh-CN`，其餘首選語系回退 `en`）；`tools/directory-names.json` 已填齊全 18 語系簡短名稱並附新加坡地區標示。
- **目前版本**：`v001 · Beta`（`version.js` 為 `v001`，頁首純文字低調顯示 `v001 · Beta by TaiOne`）。

## 預覽編號與離線單檔
- 執行 `node tools/icons.mjs` 產生圖示、`node tools/prepare-preview.mjs` 確認 `v001` 並產出零 CDN 單檔 `offline.html`。
- `offline.html` 僅保留 `#moreApps`（`https://peterkuo.github.io/webApps/`）與 `#feedback`（`https://peterkuo.github.io/webApps/feedback/?app=sg-singpost-size&lang=en`）精確白名單連結，含完整 MIT License。
- 依 `R053` 將分享按鈕 `#share` 置於「？」說明彈窗頂端，主頁守住極簡。

## 本機預覽、測試與發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
共用庫品質閘門：
```sh
node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs sg-singpost-size --strict
node C:\projects\webApp\webapp-kit\tools\concurrency-gate.mjs acquire-slot "sg-singpost-size-dev" "stability-smoke" --max 3 --ttl 300
node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs sg-singpost-size
```

## GitHub 儲存庫、Pages 與公開目錄狀態
- **目前狀態**：**已完成本機實作、驗收與乾淨本機提交（`main`），尚未建倉與推送。**
- **待辦交接**：**待 GH 發布員統一建倉（`peterkuo/sg-singpost-size`，Public）、推送 `main`、啟用 Pages（`main` `/` 根目錄）並投遞 `directory-queue`（標註 `data-region="SG"` 與 `Beta` 標籤）。**
- **Local 測試清單**：已透過 `catalog.mjs --add sg-singpost-size "SingPost Size & Rate Calc"` 登記至 `webapp-kit/catalog.local`。

## 已測項目與結果
- `node tools/icons.mjs`：PASS（產出 `icons/app-180.png`、`192.png`、`512.png`）
- `node tools/prepare-preview.mjs`：PASS（`v001`，同步產出 `offline.html`）
- `node --test tools/verify.mjs`：19/19 PASS（含 SingPost 2026 五級距邊界／方向排序／围長／最低尺寸單元測試、`(A)` 類 `en`+`zh-CN` 語系回退、18 語 `directory-names.json`、`#moreApps` + `#feedback` 離線白名單與 SW 一致性）
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs sg-singpost-size --strict`：PASS（0 error, 0 warn）
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs sg-singpost-size`（於 `concurrency-gate` 槽位保護下執行）：PASS（5/5 gates）
- 無頭 Edge 深度互動與手機 `390x844` Hit-Test（預設規格切換、`mm·g`／`cm·kg` 換算、僅看可追踪切換、Reset＋Undo、`zh-CN` 語系切換、`?` 彈窗 `#share`／`#moreApps`、`file://offline.html` 實開）：ALL PASS（0 錯誤、0 溢位、0 遮擋、手機按鈕全數 ≥ 44×44px）

## 免責與法規常數依據（2025–2026 SingPost 官方標準）
- 主畫面結果區與「？」說明頁均明示「僅供本機試算參考，非正式法律／稅務／財務意見」。
- 官方常數（2026 年 1 月 1 日生效之本地普通信件調價與現行包裹費率，含 GST）：
  - **Standard Regular Mail**：`≤ 240 × 162 × 6 mm`（最小 `140 × 90 × 0.2 mm`）、`≤ 500 g` → **S$0.62**
  - **Standard Large Mail**：`≤ 324 × 229 × 14 mm`（最小 `140 × 90 × 0.2 mm`）、`≤ 500 g` → **S$0.90**
  - **Tracked Letterbox**：`≤ 324 × 229 × 65 mm`、`≤ 2 kg` → **S$2.00**
  - **Speedpost Standard**：`≤ 600 × 400 × 300 mm`、`≤ 30 kg` → **S$6.20**
  - **Speedpost Standard（Bulky）**：`L ≤ 1,500 mm` 且 `L + 2W + 2H ≤ 3,000 mm`、`≤ 30 kg` → **S$12.30**

## 已知限制與下一步
- 轉正（移除 `Beta`）前須補齊 5 角色黑盒假人驗貨（Persona QA）與實機 Safari / Chrome 安裝測試。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T20:18:52.656Z
- **GitHub 儲存庫**：https://github.com/peterkuo/sg-singpost-size（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/sg-singpost-size/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs sg-singpost-size --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
