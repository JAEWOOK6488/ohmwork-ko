import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, SwitchField, TAU, formatSI, sig, trace } from "@/lab"

/** Both waves are 1 kHz, 1 V: one period is 1 ms, so the time shift is easy to read off. */
const PERIOD_MS = 1
const WINDOW_MS = 2
const N = 400

/** Two equal sine waves and the phase between them: shows phase as a shift in time, and what adding them gives. */
export function PhaseShiftLab() {
  const [phase, setPhase] = React.useState(90)
  const [showSum, setShowSum] = React.useState(false)

  const rad = (phase * Math.PI) / 180
  const { a, b, sum } = React.useMemo(() => {
    const a: [number, number][] = []
    const b: [number, number][] = []
    const sum: [number, number][] = []
    for (let k = 0; k <= N; k++) {
      const t = (WINDOW_MS * k) / N
      const va = Math.sin((TAU * t) / PERIOD_MS)
      const vb = Math.sin((TAU * t) / PERIOD_MS + rad)
      a.push([t, va])
      b.push([t, vb])
      sum.push([t, va + vb])
    }
    return { a, b, sum }
  }, [rad])

  const shift = (Math.abs(phase) / 360) * PERIOD_MS * 1e-3 // seconds
  // two equal sines add to one sine of amplitude 2·cos(φ/2); rounding hides the 1e-16 left over at 180°
  const sumAmp = Math.round(2 * Math.abs(Math.cos(rad / 2)) * 1e6) / 1e6
  // the crest of A in the second cycle, and the crest of B that belongs to it
  const crestA = 1.25 * PERIOD_MS
  const crestB = crestA - (phase / 360) * PERIOD_MS

  const relation = phase === 0 ? "동위상" : Math.abs(phase) === 180 ? "역위상" : phase > 0 ? "B 앞섬" : "B 뒤짐"
  let note: string
  if (phase === 0) note = "동상: 두 파형이 완전히 겹쳐서 동시에 파봉에 도달합니다. 두 파형을 더하면 진폭이 두 배가 됩니다."
  else if (Math.abs(phase) === 180) note = "역위상: A가 파봉일 때 B는 정확히 파곡에 있습니다. 두 파형을 더하면 모든 지점에서 0이 되어 완전히 상쇄됩니다."
  else
    note = `B ${phase > 0 ? "앞섬" : "뒤짐"} A ${sig(Math.abs(phase))}°: B의 파봉이 A보다 ${phase > 0 ? "빨리" : "늦게"}도달 ${formatSI(shift, "s")}, 즉 ${sig(Math.abs(phase) / 360, 3)} 주기입니다. 두 파형을 더한 진폭은 ${formatSI(sumAmp, "V")}。`

  return (
    <Lab
      title="위상차"
      hint="A와 B는 모두 1 kHz, 진폭 1 V인 사인파입니다. 위상을 드래그하여 B의 파봉(점)이 A보다 앞으로 가는지 뒤로 가는지 확인해 보세요."
      onReset={() => {
        setPhase(90)
        setShowSum(false)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: WINDOW_MS, label: "시간 (ms)" }}
          y={{ min: -2.2, max: 2.2, label: "전압 (V)", ticks: [-2, -1, 0, 1, 2] }}
          series={[
            { points: a, label: "A (기준)", color: trace.voltage },
            { points: b, label: "B", color: trace.second },
            ...(showSum ? [{ points: sum, label: "A + B", color: trace.third, dashed: true }] : []),
          ]}
          markers={[
            { x: crestA, y: 1, color: trace.voltage },
            { x: crestB, y: 1, color: trace.second },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="A에 대한 B의 위상" value={phase} onChange={setPhase} min={-180} max={180} step={5} unit="°" color={trace.second} />
        <SwitchField label="A + B 표시" hint="두 신호를 합성한 파형" checked={showSum} onChange={setShowSum} />
      </LabControls>
      <LabReadouts>
        <Readout label="위상차" value={`${sig(Math.abs(phase))}°`} sub={relation} color={trace.second} />
        <Readout label="시간차" value={formatSI(shift, "s")} sub="위상차 ÷ 360° × 주기" />
        <Readout label="A + B의 진폭" value={formatSI(sumAmp, "V")} sub="동상일 때 2 V, 역위상일 때 0" color={trace.third} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
