import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, formatSI, percent, sig, trace } from "@/lab"
import { V_CUTOFF, formatHours, openCircuitVoltage } from "./battery-model"

const STEPS = 400
const CAPACITY_MAX = 5000

interface Discharge {
  /** [discharged capacity in mAh, volts] */
  open: [number, number][]
  loaded: [number, number][]
  /** Capacity delivered before the terminal voltage reaches the cut-off, mAh. */
  delivered: number
  /** Energy delivered, Wh. */
  energy: number
}

/*
 * Terminal voltage = open-circuit voltage(state of charge) − I × r, followed
 * from full until it reaches the cut-off voltage. The area under the loaded
 * curve is the energy the load actually gets.
 */
function discharge(capacity: number, current: number, r: number): Discharge {
  const open: [number, number][] = []
  const loaded: [number, number][] = []
  let delivered = 0
  let energy = 0
  let done = false
  let prevV = 0
  let prevX = 0
  for (let k = 0; k <= STEPS; k++) {
    const soc = 1 - k / STEPS
    const ocv = openCircuitVoltage(soc)
    const v = ocv - current * r
    const x = (1 - soc) * capacity
    open.push([x, ocv])
    if (!done) {
      if (v <= V_CUTOFF) {
        if (k > 0) {
          // the exact point where the curve crosses the cut-off line
          const xCut = prevX + ((prevV - V_CUTOFF) / (prevV - v)) * (x - prevX)
          loaded.push([xCut, V_CUTOFF])
          energy += (((prevV + V_CUTOFF) / 2) * (xCut - prevX)) / 1000
          delivered = xCut
        }
        done = true
      } else {
        loaded.push([x, v])
        if (k > 0) energy += (((prevV + v) / 2) * (x - prevX)) / 1000
        delivered = x
      }
    }
    prevV = v
    prevX = x
  }
  return { open, loaded, delivered, energy }
}

/** A lithium-ion cell discharging into a constant-current load: terminal voltage against capacity drawn. */
export function BatteryLab() {
  const [current, setCurrent] = React.useState(1)
  const [capacity, setCapacity] = React.useState(2500)
  const [r, setR] = React.useState(0.08)

  const sim = React.useMemo(() => discharge(capacity, current, r), [capacity, current, r])
  const cRate = current / (capacity / 1000)
  const sag = current * r
  const heat = current * current * r
  const fraction = sim.delivered / capacity
  const hours = sim.delivered / 1000 / current
  const dead = sim.delivered <= 0
  const average = dead ? 0 : sim.energy / (sim.delivered / 1000)

  let tone: "neutral" | "warn" | "bad" = "neutral"
  let note: string
  if (dead) {
    tone = "bad"
    note = `${formatSI(current, "A")} 가 흐르면 ${formatSI(r, "Ω")} 의 내부 저항에서 전압 강하가 ${formatSI(sag, "V")}. 부하를 연결하자마자 단자 전압이 바로 ${fixed(V_CUTOFF, 1)} V 의 방전 차단 전압 아래로 떨어져 보호 기판이 즉시 차단하므로 전기를 조금도 꺼낼 수 없습니다.`
  } else if (fraction < 0.9) {
    tone = "warn"
    note = `내부 저항에서의 전압 강하 ${formatSI(sag, "V")} 때문에 단자 전압이 차단선에 먼저 닿아, 정격 용량의 ${percent(fraction)}. 남은 전기는 배터리 안에 있지만, 이렇게 큰 전류로는 꺼낼 수 없습니다.`
  } else if (cRate > 2) {
    tone = "warn"
    note = `${sig(cRate, 2)}C 방전: 용량형 셀에서 흔한 1C–2C 상한을 넘으므로 출력형 셀을 써야 합니다. 내부 저항 발열 ${formatSI(heat, "W")}, 배터리가 눈에 띄게 뜨거워집니다.`
  } else {
    note = `부하를 걸면 단자 전압이 무부하 때보다 전체적으로 ${formatSI(sag, "V")}(내부 저항 발열 ${formatSI(heat, "W")}). 방전 종지 ${fixed(V_CUTOFF, 1)} V 에서 정격 용량의 ${percent(fraction)}。`
  }

  return (
    <Lab
      title="리튬 배터리 방전 곡선"
      hint="부하 전류나 내부 저항을 키우면 단자 전압 곡선이 전체적으로 어떻게 내려가는지, 그리고 3.0 V 차단선에 어디서 먼저 닿는지 보세요."
      onReset={() => {
        setCurrent(1)
        setCapacity(2500)
        setR(0.08)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: CAPACITY_MAX, label: "방출된 용량 (mAh)", ticks: [0, 1000, 2000, 3000, 4000, 5000], format: (v) => String(Math.round(v)) }}
          y={{ min: 2.8, max: 4.4, label: "전압 (V)", format: (v) => fixed(v, 2) }}
          series={[
            { points: sim.open, label: "무부하 전압（개방）", color: trace.ref, dashed: true, width: 1.5 },
            { points: sim.loaded, label: "부하 시 단자 전압", color: trace.voltage },
          ]}
          lines={[{ y: V_CUTOFF, label: `차단 전압 ${fixed(V_CUTOFF, 1)} V`, color: trace.power }]}
          markers={dead ? [] : [{ x: sim.delivered, y: V_CUTOFF, label: `${Math.round(sim.delivered)} mAh`, color: trace.voltage }]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField
          label="부하 전류"
          value={current}
          onChange={setCurrent}
          min={0.05}
          max={10}
          log
          color={trace.current}
          format={(v) => `${formatSI(v, "A")}（${sig(v / (capacity / 1000), 2)}C）`}
        />
        <SliderField label="배터리 용량" value={capacity} onChange={setCapacity} min={500} max={CAPACITY_MAX} step={100} format={(v) => `${Math.round(v)} mAh`} />
        <SliderField label="배터리 내부 저항" value={r} onChange={setR} min={0.02} max={0.5} log unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="지속 시간" value={formatHours(hours)} />
        <Readout label="방출 용량" value={`${Math.round(sim.delivered)} mAh`} sub={`정격 용량의 ${percent(fraction)}`} />
        <Readout label="평균 전압" value={dead ? "—" : `${fixed(average, 2)} V`} color={trace.voltage} />
        <Readout label="방출 에너지" value={formatSI(sim.energy, "Wh")} sub="평균 전압 × 용량" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
