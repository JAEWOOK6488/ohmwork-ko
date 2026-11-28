import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, dbV, formatSI, percent, sig, trace, useWidth } from "@/lab"

type Shape = "square" | "saw" | "triangle"
type Scale = "linear" | "db"

const MAX_N = 30
const SAMPLES = 800
/** The readouts quote frequencies for a 1 kHz fundamental. */
const F0 = 1000

/** Fourier sine coefficient of the n-th harmonic, for a wave that swings between −1 and +1. */
function coeff(shape: Shape, n: number): number {
  const odd = n % 2 === 1
  if (shape === "square") return odd ? 4 / (Math.PI * n) : 0
  if (shape === "saw") return ((odd ? 1 : -1) * 2) / (Math.PI * n)
  return odd ? (((n - 1) / 2) % 2 === 0 ? 1 : -1) * (8 / (Math.PI * Math.PI * n * n)) : 0
}

/** Two periods of the ideal wave as corner points. */
const IDEAL: Record<Shape, [number, number][]> = {
  square: [
    [0, 1],
    [0.5, 1],
    [0.5, -1],
    [1, -1],
    [1, 1],
    [1.5, 1],
    [1.5, -1],
    [2, -1],
  ],
  saw: [
    [0, 0],
    [0.5, 1],
    [0.5, -1],
    [1.5, 1],
    [1.5, -1],
    [2, 0],
  ],
  triangle: [
    [0, 0],
    [0.25, 1],
    [0.75, -1],
    [1.25, 1],
    [1.75, -1],
    [2, 0],
  ],
}
/** Mean square of the ideal wave (Parseval: each harmonic of amplitude b carries b²/2 of it). */
const MEAN_SQUARE: Record<Shape, number> = { square: 1, saw: 1 / 3, triangle: 1 / 3 }
const NAME: Record<Shape, string> = { square: "구형파", saw: "톱니파", triangle: "삼각파" }

/** The spectrum: one bar per harmonic. Harmonics above `upTo` are drawn faint: they are not in the sum. */
function SpectrumBars({ amps, upTo, scale }: { amps: number[]; upTo: number; scale: Scale }) {
  const [ref, width] = useWidth<HTMLDivElement>(640)
  const height = 210
  const m = { l: 44, r: 14, t: 26, b: 42 }
  const pw = Math.max(40, width - m.l - m.r)
  const ph = height - m.t - m.b
  const slot = pw / MAX_N
  const barW = Math.max(2, slot * 0.62)
  const db = scale === "db"
  // linear: 0 … 1.4 × the wave's peak; dB: −60 … +5 dB relative to that peak
  const lo = db ? -60 : 0
  const hi = db ? 5 : 1.4
  const yOf = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * ph
  const base = m.t + ph
  const yTicks = db ? [-60, -40, -20, 0] : [0, 0.5, 1]
  const xTicks = [1, 5, 10, 15, 20, 25, 30]
  const cutX = m.l + upTo * slot
  const cutLeft = cutX > m.l + pw - 100
  return (
    <div ref={ref} className="w-full min-w-0">
      <div className="mb-1 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill={trace.voltage} />
          </svg>
          이미 더한 고조파
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill="var(--input)" />
          </svg>
          아직 더하지 않은
        </span>
      </div>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="차수별 고조파 진폭 막대그래프" className="block max-w-full select-none">
        <g stroke="var(--border)" strokeWidth="1">
          {yTicks.map((v) => (
            <line key={v} x1={m.l} x2={m.l + pw} y1={yOf(v)} y2={yOf(v)} />
          ))}
        </g>
        <rect x={m.l} y={m.t} width={pw} height={ph} fill="none" stroke="var(--input)" strokeWidth="1" />
        <g className="tabular fill-faint-foreground text-caption">
          {xTicks.map((n) => (
            <text key={n} x={m.l + (n - 0.5) * slot} y={base + 16} textAnchor="middle">
              {n}
            </text>
          ))}
          {yTicks.map((v) => (
            <text key={v} x={m.l - 6} y={yOf(v) + 4} textAnchor="end">
              {sig(v)}
            </text>
          ))}
          <text x={m.l + pw / 2} y={height - 6} textAnchor="middle">
            고조파 차수 n (주파수 = n × 기본파 주파수)
          </text>
          <text x={4} y={14} textAnchor="start">
            {db ? "고조파 진폭 (dB, 파형 피크 = 0 dB)" : "고조파 진폭 (파형 피크 = 1)"}
          </text>
        </g>
        {amps.map((a, k) => {
          const n = k + 1
          const v = db ? (a > 0 ? dbV(a) : -Infinity) : a
          if (!(v > lo)) return null
          const top = yOf(Math.min(v, hi))
          return (
            <rect key={n} x={m.l + (n - 0.5) * slot - barW / 2} y={top} width={barW} height={base - top} rx={Math.min(2, barW / 2)} fill={n <= upTo ? trace.voltage : "var(--input)"}>
              <title>{`제 ${n} 차 고조파, 진폭 ${sig(a, 3)}`}</title>
            </rect>
          )
        })}
        <line x1={cutX} x2={cutX} y1={m.t} y2={base} stroke="var(--faint-foreground)" strokeWidth="1.25" strokeDasharray="4 4" />
        <text x={cutX + (cutLeft ? -6 : 6)} y={m.t + 14} textAnchor={cutLeft ? "end" : "start"} className="tabular fill-faint-foreground text-caption">
          {`보존 범위: 제 ${upTo} 차까지 유지`}
        </text>
      </svg>
    </div>
  )
}

/** Build a square, sawtooth or triangle wave out of sine waves, one harmonic at a time, and watch its spectrum. */
export function FourierLab() {
  const [shape, setShape] = React.useState<Shape>("square")
  const [upTo, setUpTo] = React.useState(5)
  const [scale, setScale] = React.useState<Scale>("linear")

  const amps = React.useMemo(() => Array.from({ length: MAX_N }, (_, k) => Math.abs(coeff(shape, k + 1))), [shape])
  const synth = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const x = (2 * k) / SAMPLES // time in periods
      let y = 0
      for (let n = 1; n <= upTo; n++) {
        const b = coeff(shape, n)
        if (b !== 0) y += b * Math.sin(TAU * n * x)
      }
      pts.push([x, y])
    }
    return pts
  }, [shape, upTo])

  // which harmonics are actually in the sum (a square wave has no even ones)
  const included = amps.map((a, k) => (a > 0 && k < upTo ? k + 1 : 0)).filter((n) => n > 0)
  const last = included[included.length - 1]
  const power = included.reduce((sum, n) => sum + amps[n - 1] ** 2 / 2, 0)
  const error = Math.sqrt(Math.max(0, MEAN_SQUARE[shape] - power) / MEAN_SQUARE[shape])
  const listed = included.length <= 4 ? `제 ${included.join("、")} 차까지 유지` : `제 ${included.slice(0, 3).join("、")} … ${last} 차까지 유지`

  let note: React.ReactNode
  if (shape === "square") {
    if (included.length === 1)
      note = (
        <>
          기본파만: 진폭 약 1.27(<Tex>{String.raw`4/\pi`}</Tex>)인 사인파입니다. 구형파와 주파수는 같지만 모서리가 전혀 없습니다.
        </>
      )
    else if (last < 10) note = `제 ${last} 차 고조파까지 더함: 가장자리가 가팔라졌고, 평평한 윗면은 아직 출렁입니다. 구형파에는 홀수 차 고조파만 있어 짝수 칸은 비어 있습니다.`
    else note = `제 ${last} 차 고조파: 이미 구형파와 매우 비슷합니다. 전이 양옆의 작은 뾰족한 부분은 전이 높이의 약 9%이며, 고조파를 더 늘려도 사라지지 않고 좁아지기만 합니다.`
  } else if (shape === "saw") {
    if (included.length === 1)
      note = (
        <>
          기본파만 있습니다. 톱니파는 홀수·짝수 차 고조파가 모두 있으며, 진폭은 <Tex>{"1/n"}</Tex> 씩 감소합니다.
        </>
      )
    else if (last < 10) note = `제 ${last} 차 고조파: 경사면은 만들어졌지만 전이 부분은 여전히 둥급니다. 전이가 가파를수록 더 높은 차수의 고조파가 필요합니다.`
    else note = `제 ${last} 차 고조파: 경사면이 이미 곧습니다. 구형파와 마찬가지로 전이 양옆의 작은 뾰족한 부분은 고조파가 늘어도 사라지지 않습니다.`
  } else {
    if (included.length === 1)
      note = (
        <>
          기본파만으로도 삼각파와 꽤 비슷하며, 차이는 {percent(error)}뿐입니다. 삼각파에는 전이가 없고, 고조파는 <Tex>{"1/n^2"}</Tex> 에 따라 감쇠하며 고차 고조파는 매우 약합니다.
        </>
      )
    else note = `제 ${last} 차 고조파까지면 차이는 ${percent(error, 1)}뿐입니다. 삼각파는 뾰족한 모서리만 있고 전이가 없어서 고조파 몇 개면 충분합니다.`
  }

  return (
    <Lab
      title="사인파를 조합해 파형 만들기"
      hint="고조파를 하나씩 더해 가며, 위 그림의 합성 파형이 이상적인 파형에 어떻게 가까워지는지, 아래 스펙트럼에서 어떤 막대가 켜지는지 확인하세요."
      onReset={() => {
        setShape("square")
        setUpTo(5)
        setScale("linear")
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: 2, label: "시간 (주기)", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.5, max: 1.5, label: "전압 (V)", ticks: [-1, 0, 1] }}
          series={[
            { points: IDEAL[shape], label: `이상적인${NAME[shape]}`, color: trace.ref, dashed: true },
            { points: synth, label: `${included.length} 개 사인파의 합`, color: trace.voltage },
          ]}
        />
        <div className="mt-4">
          <SpectrumBars amps={amps} upTo={upTo} scale={scale} />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="목표 파형">
          <Segmented
            aria-label="목표 파형"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "square", label: "구형파" },
              { value: "saw", label: "톱니파" },
              { value: "triangle", label: "삼각파" },
            ]}
          />
        </ControlField>
        <SliderField label="몇 차 고조파까지 남길지" value={upTo} onChange={setUpTo} min={1} max={MAX_N} step={1} format={(v) => `제 ${v} 차까지 유지`} color={trace.voltage} />
        <ControlField label="스펙트럼의 세로축">
          <Segmented
            aria-label="스펙트럼의 세로축"
            value={scale}
            onValueChange={setScale}
            options={[
              { value: "linear", label: "선형" },
              { value: "db", label: "데시벨" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="중첩됨" value={`${included.length} 개의 사인파`} sub={listed} color={trace.voltage} />
        <Readout label="최고 주파수 성분" value={formatSI(last * F0, "Hz")} sub="기본파는 1 kHz로 계산" />
        <Readout label="이상 파형과의 차이" value={percent(error, 1)} sub="평균제곱근 오차" />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
