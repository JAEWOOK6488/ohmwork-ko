import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, sig, tex, trace } from "@/lab"

/** Typical cells, same numbers as the table in the lesson. */
const PRESETS = [
  { value: "cr2032", label: "CR2032", cap: 220, volt: 3 },
  { value: "aa", label: "5호", cap: 2500, volt: 1.5 },
  { value: "18650", label: "18650", cap: 3000, volt: 3.7 },
  { value: "bank", label: "보조 배터리", cap: 10000, volt: 3.7 },
]

const HOURS_PER_YEAR = 8760

/** Hours as the unit a person would say, as [number, unit]: 分钟, 小时, 天 or 年. */
function durationParts(hours: number): [string, string] {
  if (hours < 1) return [sig(hours * 60, 3), "분"]
  if (hours < 48) return [sig(hours, 3), "시간"]
  if (hours < HOURS_PER_YEAR) return [sig(hours / 24, 3), "일"]
  return [sig(hours / HOURS_PER_YEAR, 3), "년"]
}
const duration = (hours: number) => durationParts(hours).join(" ")

/** The time axis is logarithmic; its ticks sit on durations people know by heart. */
const TIME_TICKS: [number, string][] = [
  [1 / 60, "1분"],
  [1, "1 시간"],
  [24, "1일"],
  [720, "30일"],
  [8760, "1년"],
  [87600, "10년"],
  [876000, "100년"],
]
const timeLabel = (hours: number) => TIME_TICKS.find(([t]) => Math.abs(hours / t - 1) < 1e-9)?.[1] ?? duration(hours)

/** Runtime = capacity ÷ load current, energy = capacity × voltage. The line on the log–log plot is the whole trade-off. */
export function BatteryLifeLab() {
  const [cap, setCap] = React.useState(3000) // mAh
  const [volt, setVolt] = React.useState(3.7) // V
  const [load, setLoad] = React.useState(0.1) // A

  const hours = cap / (load * 1000)
  const energy = (cap / 1000) * volt // Wh
  const power = volt * load // W
  const preset = PRESETS.find((b) => b.cap === cap && b.volt === volt)
  const [n, unit] = durationParts(hours)
  const sum = (
    <>
      <Tex>{`\\frac{${tex.num(sig(cap, 3))}\\,\\mathrm{mAh}}{${tex.si(load, "A")}} = ${tex.num(n)}`}</Tex> {unit}
    </>
  )

  let tone: "neutral" | "warn" = "neutral"
  let note: React.ReactNode
  if (preset?.value === "cr2032" && load > 0.003) {
    // the ideal formula is furthest from the truth here: a coin cell's internal resistance is far too high for this
    tone = "warn"
    note = (
      <>
        {sum}，하지만 이것은 공식으로 계산한 값일 뿐입니다. 코인형 배터리는 내부 저항이 커서 평균 전류가 아주 작은（수 mA 이내）부하에만 적합합니다. 이렇게 큰 전류에서는 전압이 떨어져, 실제 방전 용량이 표기 값보다 훨씬 작아집니다.
      </>
    )
  } else if (hours < 1) {
    tone = "warn"
    note = (
      <>
        {sum}。1시간도 안 되어 방전됩니다. 이렇게 급격히 방전하면 대부분의 배터리는 실제 방전 용량이 표기 값보다 적고, 발열도 뚜렷합니다.
      </>
    )
  } else if (hours > 5 * HOURS_PER_YEAR) {
    tone = "warn"
    note = (
      <>
        {sum}。이는 계산상의 값일 뿐입니다. 배터리는 사용하지 않아도 서서히 방전되므로（자가 방전）, 실제로는 이렇게 오래 버틸 수 없습니다.
      </>
    )
  } else {
    note = (
      <>
        {sum}。배터리에 저장된 에너지는 총 {formatSI(energy, "Wh")} 이고, 부하가 시간당 소모하는 양은 {formatSI(power, "Wh")}。
      </>
    )
  }

  return (
    <Lab
      title="배터리 지속 시간 추정"
      hint="슬라이더를 움직여 부하 전류를 조절하세요. 전류가 10배 작아지면 지속 시간은 10배 길어집니다."
      onReset={() => {
        setCap(3000)
        setVolt(3.7)
        setLoad(0.1)
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0.01, max: 2000, log: true, label: "부하 전류 (mA)", format: (x) => sig(x, 3) }}
          y={{ min: 1 / 60, max: 3e6, log: true, label: "지속 시간", ticks: TIME_TICKS.map(([t]) => t), format: timeLabel }}
          series={[{ fn: (x) => cap / x, label: `${sig(cap, 3)} mAh 배터리의 지속 시간`, color: trace.second }]}
          markers={[{ x: load * 1000, y: hours, label: duration(hours), color: trace.second }]}
        />
      </LabStage>
      <LabControls columns={3}>
        {/* four options don't fit a half-width column on mid-size screens, so the presets get a row of their own */}
        <div className="col-span-full">
          <ControlField label="일반 배터리">
            <Segmented
              aria-label="일반 배터리"
              size="sm"
              value={preset?.value ?? ""}
              onValueChange={(id) => {
                const b = PRESETS.find((x) => x.value === id)
                if (!b) return
                setCap(b.cap)
                setVolt(b.volt)
              }}
              options={PRESETS.map((b) => ({ value: b.value, label: b.label }))}
            />
          </ControlField>
        </div>
        <SliderField label="부하 전류" value={load} onChange={setLoad} min={0.00001} max={2} log unit="A" color={trace.current} />
        <SliderField label="배터리 용량" value={cap} onChange={setCap} min={100} max={20000} log format={(c) => `${sig(c, 3)} mAh`} />
        <SliderField label="배터리 전압" value={volt} onChange={setVolt} min={1.2} max={12} step={0.1} unit="V" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="지속 시간 = 용량 ÷ 전류" value={duration(hours)} sub={hours >= 48 ? `${sig(hours, 3)} 시간` : undefined} />
        <Readout label="배터리 에너지 = 용량 × 전압" value={formatSI(energy, "Wh")} />
        <Readout label="부하 전력 = 전압 × 전류" value={formatSI(power, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
