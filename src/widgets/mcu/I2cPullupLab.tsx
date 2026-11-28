import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, formatSI, trace } from "@/lab"

const VDD = 3.3
/** The I²C spec measures rise time from 30 % to 70 % of VDD: t = RC · ln(0.7 / 0.3) ≈ 0.8473 · RC. */
const K_RISE = Math.log(0.7 / 0.3)
/** Low level the spec guarantees, and the current a standard / fast-mode device must be able to sink at it. */
const V_OL = 0.4
const I_SINK_MAX = 3e-3
/** Time window of the plot, ns. */
const T_MAX = 2000

const MODES = {
  std: { name: "표준 모드", rate: "100 kHz", limit: 1000 },
  fast: { name: "고속 모드", rate: "400 kHz", limit: 300 },
} as const

/**
 * The rising edge of an I²C line: the pull-up charges the bus capacitance, so
 * the edge is an RC curve. Rise time (30 % → 70 %) must stay under the limit
 * of the chosen speed; too small a resistor instead overloads the drivers.
 */
export function I2cPullupLab() {
  const [r, setR] = React.useState(4700)
  const [cPf, setCPf] = React.useState(100)
  const [mode, setMode] = React.useState<keyof typeof MODES>("std")

  const { name, limit } = MODES[mode]
  const tau = r * cPf * 1e-3 // ns: Ω × pF = 1e-12 s
  const t30 = -Math.log(0.7) * tau
  const t70 = -Math.log(0.3) * tau
  const rise = K_RISE * tau
  const sink = (VDD - V_OL) / r
  const slow = rise > limit
  const overload = sink > I_SINK_MAX

  let tone: "good" | "warn" | "bad" = "good"
  let note = `상승 시간 ${formatSI(rise * 1e-9, "s")}，에서${name}의 ${limit} ns 이내; 끌어내릴 때 싱크 전류 ${formatSI(sink, "A")}，3 mA도 넘지 않습니다. 이 값 조합은 쓸 수 있습니다.`
  if (overload) {
    tone = "bad"
    note = `풀업이 너무 작음: 소자가 버스를 끌어내릴 때 흡수해야 하는 전류 ${formatSI(sink, "A")}，규격의 3 mA를 초과하여 저전압 레벨이 0.4 V 이하로 내려가지 않을 수 있습니다.`
  } else if (slow) {
    tone = "warn"
    note = `상승 시간 ${formatSI(rise * 1e-9, "s")}，초과${name}의 ${limit} ns 상한: 레벨이 아직 고전압 문턱을 넘기 전에 클록이 바뀌어 버립니다. 풀업 저항을 줄이거나 속도를 낮추십시오.`
  }

  return (
    <Lab
      title="풀업 저항과 상승 에지"
      hint="소자가 신호를 놓으면 풀업 저항이 버스 커패시터를 충전합니다. 저항과 커패시턴스를 조절하며 상승 에지가 얼마나 느린지 확인하세요."
      onReset={() => {
        setR(4700)
        setCPf(100)
        setMode("std")
      }}
    >
      <LabStage>
        <Plot
          height={220}
          x={{ min: 0, max: T_MAX, label: "시간 (ns)", format: (v) => String(Math.round(v)) }}
          y={{ min: 0, max: 4.2, label: "SCL 전압 (V)", ticks: [0, 1, 2, 3, 4] }}
          series={[{ fn: (t) => VDD * (1 - Math.exp(-t / tau)), label: "놓은 뒤의 상승 에지", color: trace.voltage }]}
          lines={[
            { y: 0.7 * VDD, label: "70%" },
            { y: 0.3 * VDD, label: "30%" },
            { x: t30 + limit, label: "늦어도 여기서 70%에 도달", color: slow ? trace.power : trace.good },
          ]}
          markers={[
            { x: t30, y: 0.3 * VDD, color: trace.voltage },
            { x: t70, y: 0.7 * VDD, color: trace.voltage },
          ]}
        />
        <p className="mt-2 text-caption text-muted-foreground">두 점은 전압이 30%와 70%에 이르는 시점이며, 두 점 사이의 간격이 상승 시간입니다.</p>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="풀업 저항" value={r} onChange={setR} min={470} max={22000} log snap="E12" unit="Ω" />
        <SliderField label="버스 커패시턴스" value={cPf} onChange={setCPf} min={10} max={400} step={10} format={(v) => `${v} pF`} />
        <ControlField label="속도">
          <Segmented
            aria-label="속도"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "std", label: "100 kHz" },
              { value: "fast", label: "400 kHz" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>상승 시간 <Tex>{String.raw`\approx 0.8473\,RC`}</Tex></>} value={formatSI(rise * 1e-9, "s")} color={trace.voltage} />
        <Readout label={`${name}상한`} value={`${limit} ns`} color={slow ? trace.power : trace.good} sub={slow ? "초과" : "충족"} />
        <Readout label="끌어내릴 때의 싱크 전류" value={formatSI(sink, "A")} color={trace.current} sub={overload ? "3 mA 초과" : "상한 3 mA"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
