# LAWSON AFTER RAIN

[English](./README.md) · **繁體中文**

> **雨後的深夜街角**：店面、濕路面，以及可調的天氣。面板副標是「AFTER RAIN · 深夜雨中的街角」

<p align="center">
  <a href="https://reikama414.github.io/lawson-after-rain/">線上版</a>
  ·
  <a href="https://github.com/ReiKama414/lawson-after-rain">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license--權限">授權</a>
</p>

---

## 為什麼做

雨勢改變之後，街角仍要感覺是濕的。燈光、積水與鏡頭屬於同一個夜晚

---

## 亮點

- **時間** — 傍晚、深夜、凌晨
- **雨** — 小雨、中雨、暴雨或雨停，另有雨量與雨滴速度
- **街道** — 地面濕潤、霧氣、室內燈光、招牌與 Bloom
- **鏡頭** — 電影構圖、正面、45° 側面、店內、俯視微縮、第一人稱
- **畫質** — 自動、低、中、高、極高

---

## 技術棧

| 層級 | 選用 |
| --- | --- |
| UI | React 19 · TypeScript · Vite |
| 3D | React Three Fiber · Drei · Postprocessing |
| 動態 | GSAP |
| 狀態 | Zustand |

---

## 快速開始

```bash
npm install
npm run dev
```

開啟終端印出的本機網址

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器 |
| `npm run build` | 型別檢查並產出正式建置 |
| `npm run preview` | 預覽建置結果 |

---

## 操作

| 操作 | 行為 |
| --- | --- |
| 傍晚／深夜／凌晨 | 設定夜晚的時段 |
| 小雨／中雨／暴雨／雨停 | 設定雨勢 |
| 雨量、雨滴速度 | 調整雨下多少、落多快 |
| 地面濕潤、霧氣濃度 | 路面與空氣 |
| 室內燈光、招牌亮度、Bloom | 店內光與光暈 |
| 景深、曝光、色溫、飽和度 | 鏡頭與色彩 |
| 汽車、腳踏車、街道道具 | 顯示或隱藏 |
| 畫質 | 自動、低、中、高或極高 |
| 鏡頭按鈕 | 電影構圖、正面、45°、店內、俯視或第一人稱 |
| 第一人稱 | 拖曳環顧；點一下鎖定滑鼠；WASD 移動；Shift 奔跑 |
| 純場景，或按 `H` | 收起介面；再按 `H` 叫回 |
| 還原預設參數 | 回到預設 |

---

## 專案結構

```
lawson-after-rain/
├── src/
│   ├── scene/             # 街道、店面、雨、鏡頭、後製
│   ├── shaders/
│   ├── state/
│   ├── ui/
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| 路徑 | 用途 |
| --- | --- |
| `src/scene/World.tsx` | 場景根 |
| `src/scene/Rain.tsx` | 雨 |
| `src/scene/Building.tsx` | 店面 |
| `src/scene/CameraRig.tsx` | 鏡頭 |
| `src/ui/Panel.tsx` | 控制 |
| `src/state/store.ts` | 天氣、燈光、畫質 |

---

## 第三方

Lawson 名稱與商業外觀屬於其權利人。本倉庫是非官方場景。`package.json` 裡的依賴維持各自授權

---

## 連結

| | |
| --- | --- |
| 線上版 | [GitHub Pages](https://reikama414.github.io/lawson-after-rain/) |
| 倉庫 | [lawson-after-rain](https://github.com/ReiKama414/lawson-after-rain) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License / 權限

MIT © ReiKama414。詳見 [LICENSE](./LICENSE)。

Lawson 名稱與商業外觀屬於其權利人；本場景為非官方作品。

- [線上版](https://reikama414.github.io/lawson-after-rain/)
- [GitHub](https://github.com/ReiKama414/lawson-after-rain)
- [個人網站](https://reikama414.vercel.app/)

---

<sub>LAWSON AFTER RAIN · ReiKama414 · MIT</sub>
