# 小歇一下｜網頁小遊戲集

《老闆來了快工作！》是網站第一款遊戲。按住空白鍵或畫面上的摸魚鍵得分，在老闆開始檢查前放手。早上、中午、下午各有分數門檻，三關全過才算平安下班，也能繼續挑戰加班。

首頁提供五款遊戲。所有遊戲皆可使用畫面按鈕，並各自保存瀏覽器本機紀錄。

| 遊戲 | 核心操作 |
| --- | --- |
| 《老闆來了快工作！》 | 按住空白鍵摸魚，在巡查前放手。 |
| 《貓咪推推樂》 | A／←、D／→ 移動，空白鍵推物。在限時內闖過十關。 |
| 《冰淇淋不要倒！》 | 空白鍵放下冰球，看準重心疊高。 |
| 《手機不要砸到臉！》 | A／←、D／→ 施力修正傾斜，挑戰存活時間。 |
| 《上課賣亂來！》 | 四對四單機競賽。進場前選初始任務、難度與 10／15／20 分鐘上限，完成後可支援隊友。 |

## 啟動

在專案根目錄執行。需要 Node.js 22 以上，以及支援 WebGL 的瀏覽器。專案使用原生 HTML、CSS、JavaScript 和 WebGL，沒有第三方套件需要安裝。

```powershell
node scripts/serve.mjs
```

開啟 [本機首頁](http://127.0.0.1:4173/)。如果使用 npm，也可以執行 `npm run dev`。

## 建置與測試

```powershell
node --test
node scripts/build.mjs
node scripts/serve.mjs --dist --subpath
```

建置輸出在 `dist/`。最後一個指令會在 [本機子路徑](http://127.0.0.1:4173/arcade/) 提供建置結果，用來模擬 GitHub Pages 的儲存庫子路徑。若已啟動開發伺服器，先按 Ctrl+C 停止它。

## GitHub Pages

將專案推送至選定的 GitHub 儲存庫，在 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。推送到 `main` 或 `master` 會觸發 `Deploy arcade to GitHub Pages`。也可以在 **Actions** 頁手動執行。流程會先跑測試及建置，再部署 `dist/`。部署完成後，從工作流程的 `github-pages` 環境開啟正式網址。所有頁面與資源都使用相對路徑。 [GitHub Pages 部署文件](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## 檔案結構

```text
index.html                 統一首頁與遊戲入口
assets/
  site.css                 共用樣式
  home.js                  首頁 3D 預覽
  records.js               遊戲紀錄及音效設定
  sound.js                 共用音效開關與提示音
games/boss/
  index.html               遊戲頁面
  game.js                  操作、倒數、暫停與畫面更新
  rules.js                 計分、巡視排程與檢查判定
  office.js                固定視角的 WebGL 辦公室
games/cat/                 貓咪推物遊戲、關卡規則與 SVG 場景
games/ice-cream/           冰淇淋遊戲與 Canvas 場景
games/phone/               手機平衡遊戲、SVG 場景與難度參數
games/classroom/           四對四競賽、WebGL 教室、AI 與協作
scripts/                   本機伺服器與靜態建置
tests/                     可重複的玩法測試
.github/workflows/pages.yml GitHub Pages 部署流程
```

新增遊戲時可在 `games/` 增加自己的目錄，重用 `assets/` 中的工具，再由首頁新增入口。每款遊戲應使用獨立的紀錄 ID。

## 試玩重點

- 第一輪試著按住空白鍵，觀察 5 秒與 10 秒的倍率變化，再放開確認倍率重設。第一輪最快在約 10.4 秒進入檢查，遇到提示就放開最安全。
- 三關分別是早上 28 秒／120 分、中午 32 秒／155 分、下午 35 秒／190 分。每關最後三秒會顯示時鐘倒數和分數差距。時間到時檢查本關得分，沒達標就出局；達標後會停在過關視窗，按「繼續」才開始下一關。
- 三關全過後可結算，或進入每輪 20 秒、分數門檻逐步提高的加班。加班每輪通過後也會停下來等待玩家。三關模式獨立保存最高分、最佳進度和最長存活時間。
- 摸魚時切到其他分頁或視窗，確認時間暫停，返回後要按「繼續上班」才會恢復。
- 用手機按住摸魚鍵，確認鬆手後分數停止，也可切換音效確認靜音時的視覺提示。
