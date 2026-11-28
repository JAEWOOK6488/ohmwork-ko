import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"
import { smoothNoise } from "./shared"

/** The bits being sent, one after another. */
const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1] as const
/** Waveform samples per bit. */
const SPB = 20
/** Single-ended signalling: 0 V / 3.3 V, receiver threshold half way. */
const V_HIGH = 3.3
const V_TH = V_HIGH / 2
/** Differential pair: each line swings ±1 V around 2.5 V, in opposite directions, so A − B is ±2 V. */
const V_CM = 2.5
const V_SWING = 1
const FIRST_SEED = 1
const Y_AXIS = { min: -5, max: 8, ticks: [-4, 0, 4, 8] }
const X_TICKS = [0, 4, 8, 12, 16]

/** Interference picked up along the cable, scaled so its largest excursion is exactly 1. Repeatable for a given seed. */
function noiseShape(seed: number): number[] {
  const raw: number[] = []
  for (let i = 0; i <= BITS.length * SPB; i++) {
    const t = i / SPB
    raw.push(0.6 * smoothNoise(t * 0.9, seed * 3 + 1) + 0.4 * smoothNoise(t * 2.7, seed * 3 + 2))
  }
  const peak = Math.max(...raw.map(Math.abs)) || 1
  return raw.map((v) => v / peak)
}

/** A row of received bits; the wrong ones are underlined and coloured. */
function BitRow({ label, bits }: { label: string; bits: number[] }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-16 shrink-0 text-caption text-muted-foreground">{label}</span>
      <span className="tabular flex flex-wrap gap-x-2 text-body font-medium">
        {[0, 4, 8, 12].map((g) => (
          <span key={g}>
            {bits.slice(g, g + 4).map((b, k) =>
              b === BITS[g + k] ? (
                <span key={k}>{b}</span>
              ) : (
                <span key={k} className="text-destructive underline decoration-2 underline-offset-4">
                  {b}
                </span>
              ),
            )}
          </span>
        ))}
      </span>
    </div>
  )
}

/**
 * The same interference on a single wire and on a differential pair. On one
 * wire it pushes bits across the threshold; on the pair it lands on both
 * lines alike and drops out of the difference.
 */
export function DifferentialLab() {
  const [amp, setAmp] = React.useState(2.5)
  const [seed, setSeed] = React.useState(FIRST_SEED)

  const shape = React.useMemo(() => noiseShape(seed), [seed])
  const single: [number, number][] = []
  const lineA: [number, number][] = []
  const lineB: [number, number][] = []
  const diff: [number, number][] = []
  shape.forEach((n, i) => {
    const bit = BITS[Math.min(BITS.length - 1, Math.floor(i / SPB))]
    const x = i / SPB
    const swing = bit ? V_SWING : -V_SWING
    const a = V_CM + swing + amp * n
    const b = V_CM - swing + amp * n
    single.push([x, bit * V_HIGH + amp * n])
    lineA.push([x, a])
    lineB.push([x, b])
    diff.push([x, a - b])
  })
  // both receivers look at the middle of each bit
  const centre = (k: number) => k * SPB + SPB / 2
  const singleRx = BITS.map((_, k) => (single[centre(k)][1] > V_TH ? 1 : 0))
  const diffRx = BITS.map((_, k) => (diff[centre(k)][1] > 0 ? 1 : 0))
  const singleErrors = singleRx.filter((b, k) => b !== BITS[k]).length
  const diffErrors = diffRx.filter((b, k) => b !== BITS[k]).length
  const wrong = BITS.map((_, k) => k).filter((k) => singleRx[k] !== BITS[k])

  let tone: "neutral" | "good" | "bad" = "good"
  let note: string
  if (singleErrors > 0) {
    tone = "bad"
    note = `싱글엔드: 노이즈가 ${singleErrors} 비트를 1.65 V 임계값 너머로 밀어 잘못 읽었습니다(빨간 점). 차동: 같은 노이즈가 A와 B에 동시에 실려 뺄셈에서 상쇄됩니다, ${diffErrors === 0 ? "비트 오류 없음" : `오류 ${diffErrors} 비트`}。`
  } else if (amp > V_TH) {
    tone = "neutral"
    note = `노이즈 피크 ${fixed(amp, 1)} V로 싱글엔드 임계값을 넘을 만큼 컸지만, 이번 노이즈 조합은 샘플링 시점과 우연히 맞지 않았습니다. 노이즈를 바꿔 다시 보세요.`
  } else {
    note = `노이즈 피크 ${fixed(amp, 1)} V로는 싱글엔드 신호의 임계값(고·저 레벨이 임계값에서 각각 1.65 V 떨어져 있음)에 못 미쳐 두 방식 모두 오류가 없습니다. 계속 키우세요.`
  }

  return (
    <Lab
      title="싱글엔드 신호와 차동 신호"
      hint="두 방식으로 같은 16비트를 보내고 선로에 같은 노이즈를 겹칩니다. 노이즈를 키워 어느 쪽이 먼저 틀리는지 보세요."
      onReset={() => {
        setAmp(2.5)
        setSeed(FIRST_SEED)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-4">
          <Plot
            height={180}
            x={{ min: 0, max: BITS.length, ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "싱글엔드: 신호선의 대지 대비 전압 (V)" }}
            series={[{ points: single, label: "신호 + 노이즈", color: trace.voltage }]}
            lines={[{ y: V_TH, label: "판정 임계값 1.65 V" }]}
            markers={wrong.map((k) => ({ x: k + 0.5, y: single[centre(k)][1], color: trace.power }))}
            ariaLabel="싱글엔드 신호에 노이즈가 겹친 파형"
          />
          <Plot
            height={200}
            x={{ min: 0, max: BITS.length, label: "시간 (비트)", ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "차동: 두 선 각각의 전압과 그 차이 (V)" }}
            series={[
              { points: lineA, label: "A", color: trace.voltage, width: 1.5 },
              { points: lineB, label: "B", color: trace.second, width: 1.5 },
              { points: diff, label: "A − B (수신단은 이것만 봅니다)", color: trace.good, width: 2.5 },
            ]}
            ariaLabel="차동 쌍 A, B에 같은 노이즈가 겹친 파형과 A − B"
          />
          <div className="flex flex-col gap-1">
            <BitRow label="송신" bits={[...BITS]} />
            <BitRow label="싱글엔드 수신" bits={singleRx} />
            <BitRow label="차동 수신" bits={diffRx} />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="동상 노이즈 진폭 (피크)" value={amp} onChange={setAmp} min={0} max={4} step={0.1} unit="V" color={trace.power} />
        <ControlField label="노이즈">
          <Button onClick={() => setSeed((s) => s + 1)}>노이즈 다시 뽑기</Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="싱글엔드 비트 오류" value={`${singleErrors} / ${BITS.length} 비트`} color={trace.power} />
        <Readout label="차동 비트 오류" value={`${diffErrors} / ${BITS.length} 비트`} color={trace.good} />
        <Readout label="차동 전압 A − B" value="±2 V" sub="노이즈에 따라 변하지 않음" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
