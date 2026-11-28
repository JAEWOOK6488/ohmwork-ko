import * as React from "react"
import { Capacitor, Inductor, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Source, Tex, Wire, formatSI, percent, rk4, tex, trace } from "@/lab"

/*
 * Simplified model of a chip's supply pin.
 *
 *   regulator (ideal 3.3 V) ── R_S ── L (supply trace) ──┬── node v (the chip's VDD pin)
 *                                                        ├── C_DIE (the chip's own capacitance)
 *                                                        ├── ESR ── C (decoupling capacitor)
 *                                                        └── i_chip(t) (the chip, a current pulse)
 *
 *   L di/dt = V0 − R_S·i − v
 *   C_DIE dv/dt = i − i_chip − (v − vc) / ESR
 *   C dvc/dt = (v − vc) / ESR
 *
 * Integrated with RK4 at 0.02 ns (the ESR × C_DIE corner is 0.06 ns), sampled every 1 ns.
 * The capacitor's own inductance (ESL) and the trace between it and the pin are left out.
 */
const V0 = 3.3
const R_S = 0.3
const C_DIE = 2e-9
const ESR = 0.03
/** The pulse: starts at 20 ns, 2 ns edges, 40 ns flat top. */
const T0 = 20e-9
const TR = 2e-9
const TW = 40e-9
const T_END = 300e-9
const H = 0.02e-9
const PER_SAMPLE = 50
/** Slider floor that means "no capacitor fitted". */
const NONE = 1e-9

function pulse(t: number, amp: number) {
  if (t < T0) return 0
  if (t < T0 + TR) return (amp * (t - T0)) / TR
  if (t < T0 + TR + TW) return amp
  if (t < T0 + 2 * TR + TW) return amp * (1 - (t - T0 - TR - TW) / TR)
  return 0
}

/** Pin voltage over time, in [ns, V] pairs, plus its lowest and highest value. */
function simulate(c: number, l: number, amp: number) {
  const f = (t: number, [i, v, vc]: number[]) => {
    const ic = c > 0 ? (v - vc) / ESR : 0
    return [(V0 - R_S * i - v) / l, (i - pulse(t, amp) - ic) / C_DIE, c > 0 ? ic / c : 0]
  }
  let y = [0, V0, V0]
  let t = 0
  let min = V0
  let max = V0
  const points: [number, number][] = [[0, V0]]
  const steps = Math.round(T_END / H)
  for (let k = 1; k <= steps; k++) {
    y = rk4(f, t, y, H)
    t = k * H
    min = Math.min(min, y[1])
    max = Math.max(max, y[1])
    if (k % PER_SAMPLE === 0) points.push([t * 1e9, y[1]])
  }
  return { points, min, max }
}

/** A chip draws a sudden current pulse; the decoupling capacitor and the supply trace decide how far its pin voltage dips. */
export function DecouplingLab() {
  const [cap, setCap] = React.useState(100e-9)
  const [l, setL] = React.useState(10e-9)
  const [amp, setAmp] = React.useState(0.1)

  const none = cap < NONE * 1.1
  const c = none ? 0 : cap
  const { points, min, max } = React.useMemo(() => simulate(c, l, amp), [c, l, amp])
  const drop = V0 - min
  const over = max - V0
  const share = drop / V0
  const charge = amp * (TW + TR)
  const tone = share <= 0.05 ? "good" : share <= 0.1 ? "warn" : "bad"

  let note: string
  if (tone === "good") {
    note = none
      ? `디커플링 커패시터를 달지 않았지만 펄스는 고작 ${formatSI(amp, "A")}、배선 인덕턴스는 고작 ${formatSI(l, "H")}，강하 ${formatSI(drop, "V")}，아직 5% 이내입니다. 전류가 조금만 더 커져도 버티지 못합니다.`
      : `${formatSI(c, "F")} 커패시터가 이 전류를 받쳐 주어, 전원 핀은 고작 ${formatSI(drop, "V")}（${percent(share, 1)}) 칩은 이를 느끼지 못합니다.`
  } else if (tone === "warn") {
    note = `전원 핀 전압이 떨어짐 ${formatSI(drop, "V")}，3.3 V의 5%를 넘습니다.${none ? "100 nF 커패시터를 달아 보세요." : "커패시터를 더 크게 하거나, 레귤레이터를 칩에 더 가깝게 놓으세요."}`
  } else {
    note = `전원 핀 전압이 떨어져 ${formatSI(Math.max(0, min), "V")}로 낮아져, 줄어든 양은 ${percent(share)}。${none ? "전류는 전부 배선을 타고 들어오는데 인덕턴스에 가로막힙니다." : "커패시터가 너무 작아 이렇게 큰 전류를 받쳐 주지 못합니다."}칩이 리셋되거나 ADC 측정값이 틀어질 수 있습니다.`
  }
  if (over > 0.05 * V0) note += ` 전류가 멈추는 순간 전압이 다시 ${formatSI(max, "V")}: 배선 인덕턴스와 커패시터가 왕복 진동하는 현상입니다.`

  return (
    <Lab
      title="디커플링 커패시터 시뮬레이션"
      hint="칩이 20 ns 시점에 갑자기 전류를 끌어당깁니다. 디커플링 커패시터를 '미장착'으로 바꾸고, 배선 인덕턴스와 전류를 키운 뒤 전원 핀의 전압을 보세요."
      onReset={() => {
        setCap(100e-9)
        setL(10e-9)
        setAmp(0.1)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Source (40, 95) rot 90: + at (40, 65), − at (40, 125); text right from x 62.
            Trace inductor (95, 40): (65…125); wires (40, 65)–(40, 40)–(65, 40) and (125, 40)–(250, 40)–(250, 65); junction (150, 40).
            Decoupling cap (150, 95): (150, 65…125), wire (150, 40)–(150, 65); text right from x 170.
            Chip as a current source (250, 95): (250, 65…125), arrow down; text right from x 272.
            Return wire (40, 125)–(40, 150)–(250, 150)–(250, 125), with (150, 125)–(150, 150) and a junction at (150, 150).
            "VDD" node name at (200, 32).
          */}
          <Schematic width={320} height={165} label="레귤레이터가 배선 인덕턴스를 거쳐 칩에 전원을 공급하고, 칩 전원 핀 옆의 디커플링 커패시터는 GND에 연결합니다.">
            <Wire points={[[40, 65], [40, 40], [65, 40]]} />
            <Wire points={[[125, 40], [250, 40], [250, 65]]} />
            <Junction x={150} y={40} />
            <Wire points={[[150, 40], [150, 65]]} dashed={none} />
            <Wire points={[[40, 125], [40, 150], [250, 150], [250, 125]]} />
            <Wire points={[[150, 125], [150, 150]]} dashed={none} />
            <Junction x={150} y={150} />
            <Source x={40} y={95} rot={90} label="레귤레이터" value="3.3 V" />
            <Inductor x={95} y={40} label="배선 인덕턴스" value={formatSI(l, "H")} />
            <Capacitor x={150} y={95} rot={90} label="디커플링 커패시터" value={none ? "미장착" : formatSI(c, "F")} dim={none} />
            <Source x={250} y={95} rot={90} kind="current" label="칩" value={formatSI(amp, "A")} />
            <Label x={200} y={32} color={trace.voltage} weight={500}>
              VDD
            </Label>
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 300, label: "시간 (ns)" }}
            y={{ min: 2, max: 4.4, label: "칩 전원 핀 전압 (V)" }}
            series={[
              { points, label: "전원 핀 전압", color: trace.voltage },
              // the ±5% band as series, not labelled reference lines: a label would sit on the trace near 3.3 V
              { fn: () => V0 * 0.95, label: "±5% 한계", color: trace.ref, dashed: true, width: 1.25 },
              { fn: () => V0 * 1.05, color: trace.ref, dashed: true, width: 1.25 },
            ]}
            lines={[{ x: T0 * 1e9, label: "전류 인출 시작" }]}
            markers={[{ x: points.reduce((best, p) => (p[1] < best[1] ? p : best), points[0])[0], y: min, color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="디커플링 커패시터" value={cap} onChange={setCap} min={NONE} max={10e-6} log format={(v) => (v < NONE * 1.1 ? "미장착" : formatSI(v, "F"))} />
        <SliderField label="배선 인덕턴스" value={l} onChange={setL} min={1e-9} max={30e-9} log unit="H" />
        <SliderField label="펄스 전류" value={amp} onChange={setAmp} min={0.01} max={0.3} step={0.01} unit="A" color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="최저 전압" value={formatSI(min, "V")} color={trace.voltage} />
        <Readout label="최대 강하" value={formatSI(drop, "V")} sub={`3.3 V의 ${percent(share, 1)}`} />
        <Readout label="한 번에 빼내는 전하 Q" value={formatSI(charge, "C")} sub={<Tex>{String.raw`${tex.si(amp, "A")} \times 42\,\mathrm{ns}`}</Tex>} />
        <Readout label={<>대략 추정 <Tex>{"Q/C"}</Tex></>} value={none ? "커패시터 없음" : formatSI(charge / c, "V")} sub="커패시터만으로 공급할 때의 강하" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
