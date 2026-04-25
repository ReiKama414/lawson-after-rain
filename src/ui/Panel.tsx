import { useState, type ReactNode } from 'react'
import { useApp, type CamView, type Quality, type Settings, type TimeOfDay, type Weather } from '../state/store'
import './panel.css'

type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

function Slider({ k, label, min, max, step = 0.01, fmt }: { k: NumKey; label: string; min: number; max: number; step?: number; fmt?: (v: number) => string }) {
  const v = useApp((s) => s.settings[k])
  const set = useApp((s) => s.set)
  return (
    <label className="row">
      <span className="lbl">{label}</span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set({ [k]: parseFloat(e.target.value) } as Partial<Settings>)} />
      <span className="val">{fmt ? fmt(v) : v.toFixed(2)}</span>
    </label>
  )
}

function Toggle({ k, label }: { k: BoolKey; label: string }) {
  const v = useApp((s) => s.settings[k])
  const set = useApp((s) => s.set)
  return (
    <button className={v ? 'chip on' : 'chip'} onClick={() => set({ [k]: !v } as Partial<Settings>)}>
      {label}
    </button>
  )
}

function Segmented<T extends string>({ value, options, onPick }: { value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onPick(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}

function Section({ title, children, open: initial = true }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial)
  return (
    <section className={open ? 'sec open' : 'sec'}>
      <h3 onClick={() => setOpen(!open)}>
        {title}
        <span className="caret">{open ? '−' : '+'}</span>
      </h3>
      {open && <div className="body">{children}</div>}
    </section>
  )
}

const VIEWS: [CamView, string][] = [
  ['cinematic', '電影構圖'],
  ['front', '正面'],
  ['side45', '45° 側面'],
  ['interior', '店內'],
  ['top', '俯視微縮'],
  ['walk', '第一人稱'],
]

export function Panel() {
  const s = useApp((st) => st.settings)
  const quality = useApp((st) => st.quality)
  const auto = useApp((st) => st.autoQuality)
  const view = useApp((st) => st.view)
  const fps = useApp((st) => st.fps)
  const locked = useApp((st) => st.walkLocked)
  const uiHidden = useApp((st) => st.uiHidden)
  const { set, setWeather, setQuality, setView, toggleUi, reset } = useApp.getState()
  const [collapsed, setCollapsed] = useState(false)

  if (uiHidden) {
    return (
      <div className="pure-hint" onClick={toggleUi}>
        按 H 顯示介面
      </div>
    )
  }

  return (
    <>
      <header className="brand">
        <div className="mark">LAWSON</div>
        <div className="sub">AFTER RAIN · 深夜雨中的街角</div>
      </header>

      <aside className={collapsed ? 'panel collapsed' : 'panel'}>
        <div className="panel-head">
          <span>環境控制</span>
          <button className="icon" onClick={() => setCollapsed(!collapsed)} title="收合">
            {collapsed ? '⟨' : '⟩'}
          </button>
        </div>
        {!collapsed && (
          <div className="scroll">
            <Section title="時間與天氣">
              <Segmented<TimeOfDay> value={s.time} options={[['dusk', '傍晚'], ['night', '深夜'], ['dawn', '凌晨']]} onPick={(v) => set({ time: v })} />
              <Segmented<Weather> value={s.weather} options={[['light', '小雨'], ['medium', '中雨'], ['heavy', '暴雨'], ['stopped', '雨停']]} onPick={setWeather} />
            </Section>
            <Section title="雨與路面">
              <Slider k="rainAmount" label="雨量" min={0} max={1.5} />
              <Slider k="rainSpeed" label="雨滴速度" min={0.4} max={1.8} />
              <Slider k="wetness" label="地面濕潤" min={0} max={1} />
              <Slider k="fog" label="霧氣濃度" min={0} max={1} />
            </Section>
            <Section title="燈光">
              <Slider k="interiorLight" label="室內燈光" min={0} max={2} />
              <Slider k="signLight" label="招牌亮度" min={0} max={2} />
              <Slider k="bloom" label="Bloom" min={0} max={2.5} />
            </Section>
            <Section title="鏡頭與色彩">
              <div className="chips">
                <Toggle k="dof" label="景深" />
              </div>
              {s.dof && <Slider k="dofStrength" label="景深強度" min={0} max={1} />}
              <Slider k="exposure" label="曝光" min={0.3} max={2.5} />
              <Slider k="temperature" label="色溫" min={-1} max={1} fmt={(v) => (v < -0.05 ? '冷 ' : v > 0.05 ? '暖 ' : '') + Math.abs(v).toFixed(2)} />
              <Slider k="saturation" label="飽和度" min={0} max={1.6} />
            </Section>
            <Section title="場景道具">
              <div className="chips">
                <Toggle k="showCar" label="汽車" />
                <Toggle k="showBike" label="腳踏車" />
                <Toggle k="showProps" label="街道道具" />
              </div>
            </Section>
            <Section title="畫質">
              <Segmented<Quality | 'auto'>
                value={auto ? 'auto' : quality}
                options={[['auto', '自動'], ['low', '低'], ['medium', '中'], ['high', '高'], ['ultra', '極高']]}
                onPick={setQuality}
              />
              <div className="meta">
                目前：{({ low: '低', medium: '中', high: '高', ultra: '極高' } as const)[quality]} · {fps} FPS
              </div>
            </Section>
            <button className="reset" onClick={reset}>
              還原預設參數
            </button>
          </div>
        )}
      </aside>

      <nav className="views">
        {VIEWS.map(([v, l]) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
            {l}
          </button>
        ))}
        <span className="sep" />
        <button onClick={() => setView('cinematic')} title="恢復預設電影構圖">
          ⟲ 重設
        </button>
        <button onClick={toggleUi} title="隱藏介面 (H)">
          純場景
        </button>
      </nav>

      {view === 'walk' && (
        <div className="walk-hint">
          {locked ? 'WASD 移動 · Shift 奔跑 · 滑鼠環顧 · Esc 釋放滑鼠' : '拖曳滑鼠環顧 · 點一下鎖定滑鼠 · WASD 移動 · Q/E 轉向'}
        </div>
      )}
    </>
  )
}
