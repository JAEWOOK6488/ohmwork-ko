import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Select, SliderField, SwitchField, formatSI, percent, sig, trace, useWidth } from "@/lab"

/*
 * Power budget of the lesson's running project, a battery-powered
 * temperature / humidity logger. Every load is either working or idle:
 *
 *   I_avg = Σ ( I_work · d + I_idle · (1 − d) ),   d = t_on / T
 *
 * Loads that follow the wake cycle use d = t_on / T; an always-on load
 * (a power LED, an MCU that never sleeps) uses d = 1.
 * Runtime = capacity / I_avg. The currents are typical orders of magnitude.
 */
const MCU_RUN = 5e-3
const MCU_SLEEP = 2e-6
const SENSOR_RUN = 1e-3
const SENSOR_IDLE = 0.2e-6
const OLED_RUN = 15e-3
const OLED_IDLE = 10e-6
const RADIO_RUN = 80e-3
const RADIO_IDLE = 5e-6
const LED_RUN = 2e-3

const BATTERIES = [
  // a coin cell's internal resistance (ten ohms and up) limits the pulse it can deliver
  { value: "cr2032", label: "CR2032 코인 배터리 (약 220 mAh)", name: "CR2032", mah: 220, pulse: 15e-3 },
  { value: "aa", label: "5호 건전지 두 개 (약 2500 mAh)", name: "5호 건전지 두 개", mah: 2500, pulse: Infinity },
  { value: "18650", label: "18650 리튬 배터리 (약 2600 mAh)", name: "18650", mah: 2600, pulse: Infinity },
]

interface Row {
  id: "mcu" | "sensor" | "oled" | "radio" | "led"
  name: string
  on: boolean
  /** Share of the average current spent working / idling, in amps. */
  work: number
  idle: number
  /** Current while working, for the peak. */
  peak: number
}

function duration(hours: number): string {
  if (hours < 1) return `${sig(hours * 60, 2)} 분`
  if (hours < 72) return `${sig(hours, 3)} 시간`
  const days = hours / 24
  if (days < 730) return `${sig(days, 3)} 일`
  return `${sig(days / 365, 3)} 년`
}

const fmtPeriod = (s: number) => (s < 60 ? `${sig(s, 3)} s` : s < 3600 ? `${sig(s / 60, 3)} 분` : `${sig(s / 3600, 3)} 시간`)

const ROW_H = 38

/** Horizontal bars: each load's share of the average current, split into working and idle parts. */
function ShareBars({ rows, total }: { rows: Row[]; total: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const w = Math.max(200, width)
  const top = rows.reduce((best, r) => (r.on && r.work + r.idle > best.work + best.idle ? r : best), rows[0])
  return (
    <div ref={ref} className="mx-auto w-full max-w-xl min-w-0">
      <svg width={w} height={rows.length * ROW_H} viewBox={`0 0 ${w} ${rows.length * ROW_H}`} role="img" aria-label="각 모듈이 평균 전류에서 차지하는 비율" className="block max-w-full select-none">
        {rows.map((r, i) => {
          const y = i * ROW_H
          const sum = r.on ? r.work + r.idle : 0
          const workW = total > 0 ? (w * (r.on ? r.work : 0)) / total : 0
          const idleW = total > 0 ? (w * (r.on ? r.idle : 0)) / total : 0
          return (
            <g key={r.id} opacity={r.on ? 1 : 0.45}>
              <text x={0} y={y + 14} className="fill-foreground text-small">
                {r.name}
                {r.on && r.id === top.id ? " · 최대" : ""}
              </text>
              <text x={w} y={y + 14} textAnchor="end" className="tabular fill-muted-foreground text-caption">
                {r.on ? `${formatSI(sum, "A")} · ${percent(total > 0 ? sum / total : 0)}` : "미장착"}
              </text>
              <rect x={0} y={y + 21} width={w} height={9} rx={2} fill="var(--border)" />
              {workW > 0 && <rect x={0} y={y + 21} width={Math.max(1.5, workW)} height={9} rx={2} fill={trace.current} />}
              {idleW > 0 && <rect x={workW} y={y + 21} width={Math.max(1.5, Math.min(idleW, w - workW))} height={9} rx={2} fill={trace.current} opacity={0.4} />}
            </g>
          )
        })}
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-xs" style={{ background: trace.current }} />
          작동할 때 소모하는
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-xs opacity-40" style={{ background: trace.current }} />
          대기할 때 소모하는
        </span>
      </p>
    </div>
  )
}

/** Duty-cycled loads on a small battery: who eats the average current, and how long the cell lasts. */
export function PowerBudgetLab() {
  const [period, setPeriod] = React.useState(60)
  const [tOn, setTOn] = React.useState(0.2)
  const [battery, setBattery] = React.useState("cr2032")
  const [sleep, setSleep] = React.useState(true)
  const [sensor, setSensor] = React.useState(true)
  const [oled, setOled] = React.useState(false)
  const [radio, setRadio] = React.useState(false)
  const [led, setLed] = React.useState(false)

  const d = Math.min(1, tOn / period)
  const rows: Row[] = [
    { id: "mcu", name: "마이크로컨트롤러", on: true, work: sleep ? MCU_RUN * d : MCU_RUN, idle: sleep ? MCU_SLEEP * (1 - d) : 0, peak: MCU_RUN },
    { id: "sensor", name: "온습도 센서", on: sensor, work: SENSOR_RUN * d, idle: SENSOR_IDLE * (1 - d), peak: SENSOR_RUN },
    { id: "oled", name: "OLED 화면", on: oled, work: OLED_RUN * d, idle: OLED_IDLE * (1 - d), peak: OLED_RUN },
    { id: "radio", name: "무선 모듈", on: radio, work: RADIO_RUN * d, idle: RADIO_IDLE * (1 - d), peak: RADIO_RUN },
    { id: "led", name: "전원 표시등", on: led, work: LED_RUN, idle: 0, peak: LED_RUN },
  ]
  const active = rows.filter((r) => r.on)
  const avg = active.reduce((s, r) => s + r.work + r.idle, 0)
  const peak = active.reduce((s, r) => s + r.peak, 0)
  const idleShare = active.reduce((s, r) => s + r.idle, 0) / avg
  const cell = BATTERIES.find((b) => b.value === battery) ?? BATTERIES[0]
  const hours = cell.mah / (avg * 1000)
  const top = active.reduce((best, r) => (r.work + r.idle > best.work + best.idle ? r : best), active[0])
  const share = percent((top.work + top.idle) / avg)

  let tone: "neutral" | "good" | "warn" | "bad" = hours >= 365 * 24 ? "good" : "neutral"
  let note: string
  if (peak > cell.pulse) {
    tone = "bad"
    note = `깨어날 때 피크 전류는 ${formatSI(peak, "A")}. 코인 배터리는 내부 저항이 십여 옴 이상이라 보통 십여 mA 수준의 펄스 전류만 공급할 수 있습니다. 전류가 더 크면 전압이 무너져 마이크로컨트롤러가 바로 리셋됩니다. 배터리를 바꾸거나 대전류 모듈을 끄세요.`
  } else if (top.id === "mcu" && !sleep) {
    tone = "warn"
    note = `마이크로컨트롤러가 계속 깨어 있으면 그것만으로 5 mA가 필요해 평균 전류의 ${share}를 차지합니다. 두 번의 측정 사이에 절전 모드로 두는 것이 배터리 구동 설계의 첫걸음입니다.`
  } else if (top.id === "led") {
    tone = "warn"
    note = `상시 켜진 표시등은 2 mA가 필요해 마이크로컨트롤러 절전 전류의 1000배이며, 평균 전류의 ${share}. 배터리로 동작하는 보드에서는 표시등이 필요할 때만 한 번 깜빡입니다.`
  } else if (top.id === "radio") {
    note = `무선 모듈은 매번 잠깐만 동작하고 ${formatSI(tOn, "s")}, 그런데도 평균 전류의 ${share}. 데이터를 몇 번 모았다가 한꺼번에 보내거나, 매번 네트워크에 연결하는 시간을 줄이면 배터리 지속 시간이 바로 길어집니다.`
  } else if (top.id === "oled") {
    note = `화면을 켜면 15 mA가 필요하며, 평균 전류의 ${share}. 평소에는 꺼 두고, 버튼을 누를 때만 몇 초 동안 켭니다.`
  } else if (idleShare > 0.5) {
    note = `지금은 배터리 대부분이 대기 상태에서 소모됩니다 (${percent(idleShare)}). 깨어 있는 간격을 더 늘려도 크게 줄지 않습니다. 살펴볼 것은 각 부품의 대기 전류와 레귤레이터 자체의 정지 전류입니다.`
  } else {
    note = `가장 많이 소모하는 것은${top.name}깨어 있는 동안의 ${formatSI(tOn, "s")}, 평균 전류의 ${share}. 웨이크업 간격을 늘리거나 매번의 작업을 더 빨리 끝내면 배터리 지속 시간을 더 늘릴 수 있습니다.`
  }
  if (tone !== "bad" && hours > 5 * 365 * 24) note += " 계산 결과 5년을 넘습니다. 이 정도가 되면 배터리의 자가 방전과 수명이 병목이 되므로, 실제로는 이만큼 버티기 어렵습니다."

  return (
    <Lab
      title="온습도 기록기의 전력 예산"
      hint="각 모듈을 켜고 끄고, 웨이크업 간격과 매번의 작업 시간을 조정하며 평균 전류와 배터리 지속 시간이 어떻게 바뀌는지 확인하세요. 전류는 대표적인 크기 수준으로 잡았습니다."
      onReset={() => {
        setPeriod(60)
        setTOn(0.2)
        setBattery("cr2032")
        setSleep(true)
        setSensor(true)
        setOled(false)
        setRadio(false)
        setLed(false)
      }}
    >
      <LabStage>
        <ShareBars rows={rows} total={avg} />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="얼마나 자주 깨어날지" value={period} onChange={setPeriod} min={1} max={3600} log format={fmtPeriod} />
        <SliderField label="깨어날 때마다 얼마나 작업할지" value={tOn} onChange={setTOn} min={0.01} max={5} log unit="s" />
        <ControlField label="배터리">
          <Select aria-label="배터리" className="w-full" value={battery} onValueChange={setBattery} options={BATTERIES.map((b) => ({ value: b.value, label: b.label }))} />
        </ControlField>
        <SwitchField label="마이크로컨트롤러 유휴 시 슬립" hint="동작 5 mA, 슬립 2 μA" checked={sleep} onChange={setSleep} />
        <SwitchField label="온습도 센서" hint="측정 1 mA, 대기 0.2 μA" checked={sensor} onChange={setSensor} />
        <SwitchField label="OLED 화면 (깨어날 때 켜짐)" hint="켜짐 15 mA, 꺼짐 10 μA" checked={oled} onChange={setOled} />
        <SwitchField label="무선 모듈 (깨어날 때 네트워크 연결)" hint="송수신 80 mA, 슬립 5 μA (Wi-Fi 수준)" checked={radio} onChange={setRadio} />
        <SwitchField label="전원 표시등 (상시 켜짐)" hint="2 mA, 계속 켜짐" checked={led} onChange={setLed} />
      </LabControls>
      <LabReadouts>
        <Readout label="깨어 있는 시간 비율" value={percent(d, d < 0.1 ? 2 : 0)} />
        <Readout label="평균 전류" value={formatSI(avg, "A")} color={trace.current} />
        <Readout label="깨어날 때의 피크 전류" value={formatSI(peak, "A")} />
        <Readout label={`배터리 지속 시간 (${cell.name}）`} value={duration(hours)} sub={`여유 30% 확보: ${duration(hours * 0.7)}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
