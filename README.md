# LAWSON AFTER RAIN

**English** · [Traditional Chinese](./README.zh-TW.md)

> A **night street corner after rain**: a storefront, wet pavement, and weather you can dial in. The panel reads “AFTER RAIN · 深夜雨中的街角”.

<p align="center">
  <a href="https://reikama414.github.io/lawson-after-rain/">Live</a>
  ·
  <a href="https://github.com/ReiKama414/lawson-after-rain">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">Portfolio</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#license">License</a>
</p>

---

## Why

The corner should still feel wet after the rain changes. Light, puddles, and the camera belong to the same night.

---

## Highlights

- **Time** — Dusk, night, and dawn
- **Rain** — Light, medium, heavy, or stopped, plus amount and speed
- **Street** — Wetness, fog, interior light, sign light, and bloom
- **Cameras** — Cinematic, front, 45°, interior, overhead miniature, and first person
- **Quality** — Auto, Low, Medium, High, and Ultra

---

## Tech stack

| Layer | Choice |
| --- | --- |
| UI | React 19 · TypeScript · Vite |
| 3D | React Three Fiber · Drei · Postprocessing |
| Motion | GSAP |
| State | Zustand |

---

## Quick start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Preview the build |

---

## Usage

| Action | Behavior |
| --- | --- |
| Dusk / Night / Dawn | Set the time of night |
| Light / Medium / Heavy / Stopped | Set the rain |
| Rain amount, rain speed | Scale how much rain falls, and how fast |
| Wetness, fog | Ground and air |
| Interior, sign, bloom | Shop light and glow |
| Depth of field, exposure, temperature, saturation | Lens and color |
| Car, bicycle, street props | Show or hide those objects |
| Quality | Auto, Low, Medium, High, or Ultra |
| Camera buttons | Cinematic, front, 45°, interior, overhead, or first person |
| Walk view | Drag to look; click to lock the pointer; WASD moves; Shift runs |
| Hide UI, or `H` | Leave the scene alone; press `H` to bring the panel back |
| Reset | Restore the default settings |

---

## Project structure

```
lawson-after-rain/
├── src/
│   ├── scene/             # Street, store, rain, camera, effects
│   ├── shaders/
│   ├── state/
│   ├── ui/
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| Path | Role |
| --- | --- |
| `src/scene/World.tsx` | Scene root |
| `src/scene/Rain.tsx` | Rain |
| `src/scene/Building.tsx` | Storefront |
| `src/scene/CameraRig.tsx` | Camera views |
| `src/ui/Panel.tsx` | Controls |
| `src/state/store.ts` | Weather, lights, quality |

---

## Third-party

The Lawson name and trade dress belong to their rights holder. This repository is an unofficial scene. Dependencies in `package.json` stay under their own licenses.

---

## Links

| | |
| --- | --- |
| Live demo | [GitHub Pages](https://reikama414.github.io/lawson-after-rain/) |
| Repository | [lawson-after-rain](https://github.com/ReiKama414/lawson-after-rain) |
| Author | [ReiKama414](https://github.com/ReiKama414) |
| Portfolio | [Personal site](https://reikama414.vercel.app/) |
| Full license text | [LICENSE](./LICENSE) |

---

## License

MIT © ReiKama414. See [LICENSE](./LICENSE).

The Lawson name and trade dress belong to their rights holder; this scene is unofficial.

- [Live demo](https://reikama414.github.io/lawson-after-rain/)
- [GitHub](https://github.com/ReiKama414/lawson-after-rain)
- [Portfolio](https://reikama414.vercel.app/)

---

<sub>LAWSON AFTER RAIN · ReiKama414 · MIT</sub>
