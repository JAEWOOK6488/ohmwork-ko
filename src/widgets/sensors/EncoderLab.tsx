import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Plot, Readout, Schematic, SliderField, fixed, formatSI, trace, useFrame, usePlayback } from "@/lab"

/** Lines per revolution of this demo disc. Real ones have hundreds; 12 keeps the edges visible. */
const LINES = 12
/** Counts per revolution when every edge of A and B is counted (×4 decoding). */
const COUNTS = LINES * 4
/** Width of the scope window, s. */
const WINDOW = 1

const A_COLOR = trace.voltage
const B_COLOR = trace.second
// rows of the scope plot, as [low, high] on its y axis
const ROW_A = [2.1, 3.1] as const
const ROW_B = [0.4, 1.4] as const

// disc geometry: centre (100, 108), windows between r = 44 and r = 60, one every 30°
const CX = 100
const CY = 108
const polar = (r: number, degFromTop: number) => {
  const a = (degFromTop * Math.PI) / 180
  return `${(CX + r * Math.sin(a)).toFixed(2)} ${(CY - r * Math.cos(a)).toFixed(2)}`
}
/** The 12 windows: window j spans 30j − 15° … 30j° clockwise from the top when the disc is at 0°. */
const WINDOWS = Array.from({ length: LINES }, (_, j) => {
  const a0 = 30 * j - 15
  const a1 = 30 * j
  return `M${polar(60, a0)}A60 60 0 0 1 ${polar(60, a1)}L${polar(44, a1)}A44 44 0 0 0 ${polar(44, a0)}Z`
})
/** Sensor A looks at the top of the track; B sits a quarter of a line pitch further on (37.5° = 30° + 7.5°). */
const SENSOR_A = { x: CX, y: CY - 52 }
const SENSOR_B = { x: CX + 52 * Math.sin((37.5 * Math.PI) / 180), y: CY - 52 * Math.cos((37.5 * Math.PI) / 180) }

/** Quarter-cycle 0…3 for a position in counts: 0 → A1 B0, 1 → A1 B1, 2 → A0 B1, 3 → A0 B0. */
const quadrant = (counts: number) => ((Math.floor(counts) % 4) + 4) % 4
const levelA = (q: number) => (q < 2 ? 1 : 0)
const levelB = (q: number) => (q === 1 || q === 2 ? 1 : 0)

/**
 * What a scope shows on A and B over the last WINDOW seconds, assuming the
 * shaft has been turning steadily at `revPerSec` and is now at `now` counts.
 * Edges are placed exactly, not sampled.
 */
function scope(now: number, revPerSec: number) {
  const then = now - revPerSec * COUNTS * WINDOW
  const a: [number, number][] = []
  const b: [number, number][] = []
  let lastRise: number | null = null
  const push = (time: number, q: number) => {
    a.push([time, levelA(q) ? ROW_A[1] : ROW_A[0]])
    b.push([time, levelB(q) ? ROW_B[1] : ROW_B[0]])
  }
  push(-WINDOW, quadrant(then))
  const span = now - then
  if (Math.abs(span) > 1e-9) {
    const timeOf = (k: number) => -WINDOW + ((k - then) / span) * WINDOW
    if (span > 0) {
      // forward: crossing integer k upward enters quarter-cycle k mod 4
      for (let k = Math.floor(then) + 1; k <= Math.floor(now); k++) {
        const q = ((k % 4) + 4) % 4
        push(timeOf(k), q)
        if (q === 0) lastRise = timeOf(k)
      }
    } else {
      // reverse: crossing integer k downward enters quarter-cycle (k − 1) mod 4
      for (let k = Math.floor(then); k > now; k--) {
        const q = (((k - 1) % 4) + 4) % 4
        push(timeOf(k), q)
        if (q === 1) lastRise = timeOf(k)
      }
    }
  }
  push(0, quadrant(now))
  return { a, b, lastRise }
}

/**
 * Incremental encoder: a slotted disc, two sensors a quarter pitch apart, and
 * the two square waves they make. Which one leads tells the direction; every
 * edge moves the counter by one.
 */
export function EncoderLab() {
  const [rpm, setRpm] = React.useState(20)
  const [pos, setPos] = React.useState(0)
  const playback = usePlayback()
  const revPerSec = rpm / 60
  useFrame((dt) => setPos((p) => p + revPerSec * dt), playback.playing && rpm !== 0)

  // position in counts; the nudge keeps a value that should be a whole number from landing just below it
  const u = pos * COUNTS + 1e-9
  const count = Math.floor(u)
  const q = quadrant(u)
  const aHigh = levelA(q) === 1
  const bHigh = levelB(q) === 1
  const angle = (count * 360) / COUNTS
  const discDeg = Number((((pos * 360) % 360) + 360).toFixed(2)) % 360
  const { a, b, lastRise } = scope(u, revPerSec)
  const forward = rpm > 0

  const note =
    rpm === 0
      ? `정지: A, B 모두 더 이상 바뀌지 않아 카운트가 ${count}. 이 값은 카운터 안에만 존재해 전원을 끄면 사라지므로, 증분형 엔코더는 전원을 켠 뒤 영점을 먼저 찾아야 합니다.`
      : forward
        ? "정회전: A가 먼저 전환되고 B는 주기의 4분의 1만큼 늦게 따라갑니다. A가 상승할 때 B는 아직 low이므로 카운트를 올립니다."
        : "역회전: 이번에는 B가 먼저 전환됩니다. A가 상승할 때 B는 이미 high이므로 카운트를 내립니다."

  return (
    <Lab
      title="직교 엔코더 실험대"
      hint="코드 디스크는 한 바퀴에 12개의 선이 있고, A, B 두 프로브는 4분의 1칸씩 어긋나 있습니다. 회전 속도를 음수로 드래그해 디스크를 역회전시키고, 어느 쪽이 먼저 전환되는지 확인하세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setRpm(20)
        setPos(0)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Disc (200 × 190): centre (100, 108), rim r = 64, windows r = 44…60.
            Sensor A at the top of the track (100, 56), name above the rim at (100, 34).
            Sensor B 37.5° clockwise at about (131.7, 66.7), name outside the rim at (152, 48).
          */}
          <Schematic width={200} height={190} label="투광 창 12개가 있는 코드 디스크, 위쪽에 A, B 두 프로브">
            <g transform={`rotate(${discDeg} ${CX} ${CY})`}>
              <circle cx={CX} cy={CY} r={64} fill="var(--input)" />
              {WINDOWS.map((d) => (
                <path key={d} d={d} fill="var(--sunken)" stroke="none" />
              ))}
              <circle cx={CX} cy={CY - 28} r={3.5} fill="currentColor" stroke="none" />
            </g>
            <circle cx={CX} cy={CY} r={7} fill="var(--background)" />
            <circle cx={SENSOR_A.x} cy={SENSOR_A.y} r={6} fill={aHigh ? A_COLOR : "var(--background)"} />
            <circle cx={SENSOR_B.x} cy={SENSOR_B.y} r={6} fill={bHigh ? B_COLOR : "var(--background)"} />
            <Label x={100} y={34} color={A_COLOR} weight={600}>
              A
            </Label>
            <Label x={152} y={48} color={B_COLOR} weight={600}>
              B
            </Label>
          </Schematic>
          <Plot
            height={190}
            hover={false}
            ariaLabel="A, B 두 상 구형파의 시간에 따른 변화"
            x={{ min: -WINDOW, max: 0, label: "시간 (s)" }}
            y={{ min: 0, max: 4, ticks: [ROW_B[0], ROW_A[0]], format: (v) => (v > 1.5 ? "A" : "B") }}
            series={[
              { points: a, step: true, label: "A 상", color: A_COLOR },
              { points: b, step: true, label: "B 상", color: B_COLOR },
            ]}
            lines={lastRise == null ? [] : [{ x: lastRise, label: forward ? "A 상승, B는 low" : "A 상승, B는 high" }]}
          />
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="회전 속도(양수는 시계 방향, 음수는 반시계 방향)" value={rpm} onChange={setRpm} min={-60} max={60} step={5} format={(v) => `${fixed(v, 0)} 회전/분`} />
      </LabControls>
      <LabReadouts>
        <Readout label="방향" value={rpm === 0 ? "정지" : forward ? "정회전" : "역회전"} sub={rpm === 0 ? "전환 없음" : forward ? "A가 B보다 앞섬" : "B가 A보다 앞섬"} />
        <Readout label="카운트(4체배)" value={fixed(count, 0)} sub={`한 바퀴당 ${COUNTS} 카운트`} />
        <Readout label="회전한 각도" value={`${fixed(angle, 1)}°`} sub={`1 카운트 = ${360 / COUNTS}°`} />
        <Readout label="A 상 주파수" value={formatSI(Math.abs(revPerSec) * LINES, "Hz")} color={A_COLOR} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
