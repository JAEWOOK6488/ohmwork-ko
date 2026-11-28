import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, clamp, fixed, sig, tex, trace } from "@/lab"

type Kind = "voltage" | "power"

const R_MIN = 0.001
const R_MAX = 1000

/** "2 倍", "0.707 倍", "1/1000": small ratios read better as fractions. */
function times(x: number): string {
  return x >= 0.1 ? `${sig(x, 3)} 배` : `1/${sig(1 / x, 3)}`
}

/** "+6.0 dB" / "−3.0 dB" / "0.0 dB". */
function signedDb(db: number): string {
  const v = Math.round(db * 10) / 10 || 0
  return `${v > 0 ? "+" : ""}${fixed(v, 1)} dB`
}

/** What a round dB value means, when the current value is close to one. */
const LANDMARKS: [number, string][] = [
  [0, "0 dB는 1배: 증폭도 감쇠도 없다."],
  [3, "+3 dB: 전력은 2배, 전압은 1.41배."],
  [-3, "−3 dB: 전력은 절반, 전압은 0.707배가 된다. RC 필터의 차단 주파수는 바로 이 지점으로 정의된다."],
  [6, "+6 dB: 전압은 2배, 전력은 4배."],
  [-6, "−6 dB: 전압은 절반, 전력은 1/4 남음."],
  [10, "+10 dB: 전력 10배, 전압은 약 3.16배."],
  [-10, "−10 dB: 전력은 1/10 남음, 전압은 약 0.316배."],
  [20, "+20 dB: 전압 10배, 전력 100배."],
  [-20, "−20 dB: 전압은 1/10, 전력은 1/100 남음."],
  [40, "+40 dB: 전압 100배, 전력 1만 배."],
  [-40, "−40 dB: 전압은 1/100, 전력은 1/10000 남음."],
  [60, "+60 dB: 전압 1000배, 전력 100만 배."],
  [-60, "−60 dB: 전압은 1/1000, 전력은 100만분의 1 남음."],
]

/** Ratio ↔ decibels, for voltage ratios (20·log) and power ratios (10·log). The two sliders are the same position on two scales. */
export function DecibelLab() {
  const [kind, setKind] = React.useState<Kind>("voltage")
  const [ratio, setRatio] = React.useState(2)

  const k = kind === "voltage" ? 20 : 10
  const db = k * Math.log10(ratio)
  // the same dB figure, read as a voltage ratio and as a power ratio (power ∝ voltage²)
  const vRatio = kind === "voltage" ? ratio : Math.sqrt(ratio)
  const pRatio = kind === "voltage" ? ratio * ratio : ratio

  const landmark = LANDMARKS.find(([v]) => Math.abs(db - v) < 0.25)
  const note = landmark
    ? landmark[1]
    : `${signedDb(db)}: 전압은 원래의 ${times(vRatio)}, 전력은 원래의 ${times(pRatio)}。${db > 0 ? "양의 dB는 증폭을 뜻합니다." : "음의 dB는 감쇠를 뜻합니다."}`

  return (
    <Lab
      title="배수와 데시벨 상호 변환"
      hint="두 슬라이더는 같은 위치를 나타내는 두 가지 눈금입니다. 위쪽은 배수(로그 눈금), 아래쪽은 dB(균등 눈금)입니다. 전압비와 전력비를 번갈아 바꿔 보며 같은 배수가 몇 dB에 해당하는지 확인하세요."
      onReset={() => {
        setKind("voltage")
        setRatio(2)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: R_MIN, max: R_MAX, log: true, label: "배수", ticks: [0.01, 1, 100], format: (v) => `×${sig(v, 3)}` }}
          y={{ min: -60, max: 60, label: "데시벨 (dB)", ticks: [-60, -40, -20, 0, 20, 40, 60] }}
          series={[
            { fn: (x) => 20 * Math.log10(x), label: "전압비: 20·lg(배수)", color: trace.voltage, dashed: kind !== "voltage", width: kind === "voltage" ? 2.5 : 1.5 },
            { fn: (x) => 10 * Math.log10(x), label: "전력비: 10·lg(배수)", color: trace.power, dashed: kind !== "power", width: kind === "power" ? 2.5 : 1.5 },
          ]}
          lines={[{ x: ratio }, { y: db }]}
          markers={[{ x: ratio, y: db, color: kind === "voltage" ? trace.voltage : trace.power }]}
        />
      </LabStage>
      <LabControls columns={1}>
        <ControlField label="이 배수가 나타내는 것:">
          <Segmented
            aria-label="이 배수가 나타내는 것:"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "voltage", label: "전압비" },
              { value: "power", label: "전력비" },
            ]}
          />
        </ControlField>
        <SliderField label="배수" value={ratio} onChange={setRatio} min={R_MIN} max={R_MAX} log format={(v) => `× ${sig(v, 3)}`} />
        <SliderField
          label="데시벨"
          value={db}
          onChange={(v) => setRatio(clamp(Number((10 ** (v / k)).toPrecision(4)), R_MIN, R_MAX))}
          min={-3 * k}
          max={3 * k}
          step={0.5}
          format={signedDb}
        />
      </LabControls>
      <LabReadouts>
        <Readout label="데시벨 값" value={signedDb(db)} sub={<Tex>{String.raw`${k} \lg ${tex.num(sig(ratio, 3))}`}</Tex>} />
        <Readout label="전압에 해당" value={times(vRatio)} color={trace.voltage} />
        <Readout label="전력에 해당" value={times(pRatio)} color={trace.power} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
