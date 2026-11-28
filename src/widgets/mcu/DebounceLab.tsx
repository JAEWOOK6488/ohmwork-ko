import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"

const VDD = 3.3
/** Time window of the plots, ms. */
const T_MAX = 80
const TICKS = [0, 20, 40, 60, 80]

/** One click of the button: the instants (ms) at which the contact toggles while closing, then while opening. */
interface Bounce {
  press: number[]
  release: number[]
}

/** What the lab shows before the first click: 4 falling edges on the way down, 1 more on the way up. */
const FIRST: Bounce = { press: [5, 5.9, 7.2, 8.1, 9.6, 10.5, 12], release: [33, 34.1, 35.4] }

/** A fresh, random bounce pattern. Only called from the click handler, never while rendering. */
function randomBounce(): Bounce {
  const burst = (start: number, pairs: number) => {
    const out: number[] = []
    let t = start
    for (let k = 0; k < 2 * pairs + 1; k++) {
      out.push(Math.round(t * 10) / 10)
      t += 0.8 + Math.random() * 1.2
    }
    return out
  }
  return { press: burst(5, 1 + Math.floor(Math.random() * 3)), release: burst(32 + Math.random() * 2, Math.floor(Math.random() * 3)) }
}

/**
 * Software debouncing: a new level only counts once the raw signal has held
 * it for `hold` ms. Returns the instants at which the accepted state toggles
 * (it starts high, so even entries are presses).
 */
function debounce(edges: number[], hold: number): number[] {
  const out: number[] = []
  let raw = 1
  let state = 1
  edges.forEach((e, k) => {
    raw = 1 - raw
    const next = edges[k + 1] ?? Number.POSITIVE_INFINITY
    if (raw !== state && next - e >= hold) {
      state = raw
      out.push(e + hold)
    }
  })
  return out
}

/** Staircase points for a signal that starts high and toggles at each edge. */
function staircase(edges: number[], high: number): [number, number][] {
  const pts: [number, number][] = [[0, high]]
  let level = 1
  for (const e of edges) {
    if (e > T_MAX) break
    level = 1 - level
    pts.push([e, level * high])
  }
  pts.push([T_MAX, level * high])
  return pts
}

/**
 * One press of a real push button: the raw pin signal bounces for a few
 * milliseconds, and the MCU counts every falling edge unless the firmware
 * waits for the level to settle. Drag the debounce time to see the count.
 */
export function DebounceLab() {
  const [bounce, setBounce] = React.useState<Bounce>(FIRST)
  const [hold, setHold] = React.useState(10)

  const edges = [...bounce.press, ...bounce.release]
  const clean = debounce(edges, hold)
  const rawFalls = edges.length / 2
  const count = Math.ceil(clean.length / 2)
  /** How long the contact really stayed closed between the two bursts. */
  const held = bounce.release[0] - bounce.press[bounce.press.length - 1]
  const falls = clean.filter((_, k) => k % 2 === 0)

  let tone: "good" | "warn" | "bad"
  let note: string
  if (count === 0) {
    tone = "bad"
    note = `디바운스 시간 ${hold} ms가 이번 누름 지속 시간(약 ${fixed(held, 1)} ms)보다 길어서 이번 누름이 인식되지 않았다. 실제 버튼은 보통 100 ms 이상 눌리므로 10–20 ms 디바운스로는 놓치지 않는다.`
  } else if (count === 1) {
    tone = "good"
    note = `레벨이 ${hold} ms 동안 유지되어야 인정됩니다. 이보다 짧은 튐은 모두 무시되어 한 번 누른 것으로만 셉니다. 대신 ${hold} ms 늦게 반응하지만 사람은 느끼지 못합니다.`
  } else if (hold === 0) {
    tone = "warn"
    note = `디바운스가 없으면 모든 하강 에지가 누름으로 처리됩니다. 한 번만 눌렀는데 마이크로컨트롤러는 ${count} 번을 셉니다.`
  } else {
    tone = "warn"
    note = `${hold} ms로는 부족합니다: 더 긴 튐은 새로운 누름으로 처리되어 ${count} 번을 셉니다.`
  }

  return (
    <Lab
      title="키 튐과 디바운싱"
      hint="키에 풀업이 연결되어 있습니다: 놓으면 고준위, 누르면 저준위입니다. 한 번 누른 뒤 디바운스 시간을 끌어 보세요."
      onReset={() => {
        setBounce(FIRST)
        setHold(10)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          <Plot
            height={150}
            x={{ min: 0, max: T_MAX, ticks: TICKS }}
            y={{ min: -0.5, max: 4, label: "핀 전압 (V)", ticks: [0, VDD] }}
            series={[{ points: staircase(edges, VDD), label: "원본 신호: 접점이 튀는 중", color: trace.voltage, step: true }]}
            ariaLabel="키 핀의 원본 전압"
          />
          <Plot
            height={170}
            x={{ min: 0, max: T_MAX, label: "시간 (ms)", ticks: TICKS }}
            y={{ min: -0.25, max: 1.5, label: "프로그램이 판단한 레벨 (0 / 1)", ticks: [0, 1] }}
            series={[{ points: staircase(clean, 1), label: "디바운스 후", color: trace.second, step: true }]}
            markers={falls.filter((x) => x <= T_MAX).map((x) => ({ x, y: 0.5, color: trace.power }))}
            ariaLabel="디바운스 후 프로그램이 판단한 레벨"
          />
          <p className="text-caption text-muted-foreground">점: 마이크로컨트롤러가 여기서 「누름」 한 번을 기록합니다. 튐을 보기 위해 이번에는 30 ms 미만으로만 눌렀습니다.</p>
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="버튼">
          <Button onClick={() => setBounce(randomBounce())}>버튼 누르기</Button>
        </ControlField>
        <SliderField label="디바운스 시간" value={hold} onChange={setHold} min={0} max={30} step={0.5} unit="ms" color={trace.second} />
      </LabControls>
      <LabReadouts>
        <Readout label="원본 신호의 하강 에지" value={`${rawFalls} 개`} color={trace.voltage} />
        <Readout label="접점이 안정적으로 닫혔습니다" value={`${fixed(held, 1)} ms`} />
        <Readout label="마이크로컨트롤러 카운트:" value={`${count} 회 누름`} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
