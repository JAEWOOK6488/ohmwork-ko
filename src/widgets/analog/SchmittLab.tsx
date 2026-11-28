import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, fixed, formatSI, trace } from "@/lab"

const VCC = 5
const MID = 2.5
const SWING = 2 // the clean signal is a sine between 0.5 V and 4.5 V
const WINDOW = 40 // ms: two periods
const PERIOD = 20
const SAMPLES = 480
const EXPECTED = 4 // a clean signal crosses the middle four times in two periods

/** One fixed stretch of white noise in −1…1 (same every render, so the picture holds still). */
const NOISE = (() => {
  let seed = 20251124
  return Array.from({ length: SAMPLES + 1 }, () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return (((x ^ (x >>> 14)) >>> 0) / 4294967296) * 2 - 1
  })
})()

/** A comparator with two thresholds: it flips high above the upper one and low below the lower one. */
export function SchmittLab() {
  const [hyst, setHyst] = React.useState(0)
  const [noise, setNoise] = React.useState(0.3)

  const upper = MID + hyst / 2
  const lower = MID - hyst / 2

  const { input, output, flips } = React.useMemo(() => {
    const input: [number, number][] = []
    const output: [number, number][] = []
    let high = false
    let flips = 0
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      // starts at the bottom of the sine, so the output starts low
      const v = MID - SWING * Math.cos((TAU * t) / PERIOD) + noise * NOISE[k]
      if (!high && v > upper) {
        high = true
        flips++
      } else if (high && v < lower) {
        high = false
        flips++
      }
      input.push([t, v])
      output.push([t, high ? VCC : 0])
    }
    return { input, output, flips }
  }, [noise, upper, lower])

  const extra = flips - EXPECTED
  let tone: "neutral" | "good" | "warn" | "bad"
  let note: string
  if (extra > 0) {
    tone = "bad"
    note = `입력이 문턱 근처에서 잡음에 밀려 임계선을 오락가락해서, 출력도 그만큼 더 뒤집혔습니다. ${extra} 회. 마이크로컨트롤러는 이 잔떨림을 여러 번의 버튼 입력이나 여러 개의 펄스로 받아들입니다.${hyst === 0 ? "히스테리시스를 추가하세요." : "히스테리시스가 아직 충분히 넓지 않으니 계속 늘리세요."}`
  } else if (hyst === 0) {
    tone = "neutral"
    note = "입력이 깨끗하여 한 문턱에서도 4회만 뒤집힙니다. 잡음을 다시 더해 확인해 보세요."
  } else if (hyst < 2 * noise) {
    tone = "warn"
    note = `이 부분은 틀리지 않았지만, 히스테리시스（${formatSI(hyst, "V")}）가 잡음의 피크-피크 값（${formatSI(2 * noise, "V")}）보다 아직 작아서, 잡음이 다르면 잘못 뒤집힐 수 있습니다.`
  } else {
    tone = "good"
    note = `히스테리시스 ${formatSI(hyst, "V")} 이 잡음의 피크-피크 값（${formatSI(2 * noise, "V")}）보다 넓습니다: 상 문턱을 넘어 올라간 뒤에는 하 문턱까지 내려와야 다시 뒤집히므로, 잡음이 닿지 않습니다. 대가로 뒤집히는 시점이 조금 늦어집니다.`
  }

  return (
    <Lab
      title="슈미트 트리거: 히스테리시스가 있는 비교기"
      hint="히스테리시스가 0이면 일반 비교기입니다. 히스테리시스를 올려 가며 출력의 잔떨림이 언제 사라지는지 보세요."
      onReset={() => {
        setHyst(0)
        setNoise(0.3)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW, label: "시간 (ms)" }}
          y={{ min: -0.5, max: 5.5, label: "전압 (V)", ticks: [0, 1, 2, 3, 4, 5] }}
          series={[
            { points: input, label: "입력 (잡음 포함)", color: trace.voltage, width: 1.5 },
            { points: output, label: "출력", color: trace.second, step: true },
            { fn: () => upper, label: hyst === 0 ? "문턱" : "상·하 문턱", color: trace.ref, dashed: true, width: 1.25 },
            { fn: () => lower, color: trace.ref, dashed: true, width: 1.25 },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="히스테리시스 폭 (상·하 문턱의 차)" value={hyst} onChange={setHyst} min={0} max={3} step={0.05} format={(v) => `${fixed(v, 2)} V`} />
        <SliderField label="잡음 진폭 (피크)" value={noise} onChange={setNoise} min={0} max={0.6} step={0.02} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="상 문턱" value={`${fixed(upper, 2)} V`} />
        <Readout label="하 문턱" value={`${fixed(lower, 2)} V`} />
        <Readout label="출력 뒤집힘 횟수" value={`${flips} 차까지 유지`} color={trace.second} sub={`깨끗한 신호에서는 ${EXPECTED} 차까지 유지`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
