import * as React from "react"
import {
  Capacitor,
  ControlField,
  Diode,
  Inductor,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  PlayButton,
  Plot,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Source,
  Switch,
  Tex,
  Wire,
  clamp,
  fixed,
  formatSI,
  percent,
  sig,
  tex,
  trace,
  usePlayback,
  useTime,
} from "@/lab"

type Mode = "buck" | "boost"
type Phase = "on" | "off" | "idle"

interface Preset {
  vin: number
  d: number
  l: number
  f: number
  i: number
}

/** Everyday designs: 12 V → 5 V at 1 A, and one lithium cell → 5 V at 0.5 A. */
const PRESETS: Record<Mode, Preset> = {
  buck: { vin: 12, d: 0.42, l: 22e-6, f: 500e3, i: 1 },
  boost: { vin: 3.7, d: 0.26, l: 10e-6, f: 500e3, i: 0.5 },
}
/** The boost duty cycle stops at 0.85: 1 / (1 − D) runs away beyond that. */
const RANGE: Record<Mode, { vin: [number, number]; d: [number, number] }> = {
  buck: { vin: [5, 24], d: [0.1, 0.9] },
  boost: { vin: [2.5, 12], d: [0.1, 0.85] },
}
/** Switching periods per real second in the slow-motion replay. */
const REPLAY_SPEED = 0.4
/** Current that makes the dots on the wires look fast. */
const I_SCALE = 3

interface Operating {
  /** Continuous conduction: the inductor current never reaches zero. */
  ccm: boolean
  vout: number
  /** What the ideal (continuous-mode) formula gives. */
  ideal: number
  iMin: number
  iPeak: number
  /** Average inductor current. */
  iAvg: number
  /** Fraction of the period during which the inductor current falls. */
  d2: number
}

/*
 * Lossless converter with a fixed duty cycle (no feedback loop) feeding a
 * constant load current. In continuous mode the textbook formulas hold. When
 * half the ripple exceeds the average inductor current the converter is in
 * discontinuous mode, and the output follows from charge balance instead.
 */
function solve(mode: Mode, vin: number, d: number, l: number, f: number, iOut: number): Operating {
  if (mode === "buck") {
    const ideal = d * vin
    const ripple = ((vin - ideal) * d) / (l * f)
    if (iOut >= ripple / 2) return { ccm: true, vout: ideal, ideal, iMin: iOut - ripple / 2, iPeak: iOut + ripple / 2, iAvg: iOut, d2: 1 - d }
    const vout = vin / (1 + (2 * l * f * iOut) / (d * d * vin))
    const iPeak = ((vin - vout) * d) / (l * f)
    const d2 = Math.min(1 - d, ((vin - vout) * d) / vout)
    return { ccm: false, vout, ideal, iMin: 0, iPeak, iAvg: iOut, d2 }
  }
  const ideal = vin / (1 - d)
  const ripple = (vin * d) / (l * f)
  const iAvg = iOut / (1 - d)
  if (iAvg >= ripple / 2) return { ccm: true, vout: ideal, ideal, iMin: iAvg - ripple / 2, iPeak: iAvg + ripple / 2, iAvg, d2: 1 - d }
  const vout = vin * (1 + (vin * d * d) / (2 * l * f * iOut))
  const d2 = Math.min(1 - d, (vin * d) / (vout - vin))
  return { ccm: false, vout, ideal, iMin: 0, iPeak: ripple, iAvg: (ripple * (d + d2)) / 2, d2 }
}

/** Round up to 1, 2 or 5 times a power of ten: an axis limit that only moves in big steps. */
function niceCeil(v: number) {
  if (!(v > 0)) return 1
  const mag = 10 ** Math.floor(Math.log10(v))
  const n = v / mag
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag
}

/** Buck and boost converters: the two switch states, the switch-node square wave and the inductor's triangle current. */
export function BuckBoostLab() {
  const [mode, setMode] = React.useState<Mode>("buck")
  const [vinRaw, setVin] = React.useState(PRESETS.buck.vin)
  const [dRaw, setD] = React.useState(PRESETS.buck.d)
  const [l, setL] = React.useState(PRESETS.buck.l)
  const [f, setF] = React.useState(PRESETS.buck.f)
  const [iOut, setIOut] = React.useState(PRESETS.buck.i)
  const playback = usePlayback()
  const time = useTime(playback.playing)

  const load = (m: Mode) => {
    const p = PRESETS[m]
    setMode(m)
    setVin(p.vin)
    setD(p.d)
    setL(p.l)
    setF(p.f)
    setIOut(p.i)
  }

  const range = RANGE[mode]
  const vin = clamp(vinRaw, range.vin[0], range.vin[1])
  const d = clamp(dRaw, range.d[0], range.d[1])
  const buck = mode === "buck"
  const op = solve(mode, vin, d, l, f, iOut)
  const ripple = op.iPeak - op.iMin
  const rippleRatio = ripple / op.iAvg
  const hasIdle = op.d2 < 1 - d - 1e-9

  // two switching periods, time in μs
  const period = 1e6 / f
  const current: [number, number][] = []
  const node: [number, number][] = []
  for (let n = 0; n < 2; n++) {
    const t0 = n * period
    current.push([t0, op.iMin], [t0 + d * period, op.iPeak])
    node.push([t0, buck ? vin : 0], [t0 + d * period, buck ? 0 : op.vout])
    if (hasIdle) {
      current.push([t0 + (d + op.d2) * period, 0])
      node.push([t0 + (d + op.d2) * period, buck ? op.vout : vin])
    }
  }
  current.push([2 * period, op.iMin])
  node.push([2 * period, node[node.length - 1][1]])

  // where the slow-motion replay is right now
  const cycles = (time * REPLAY_SPEED) % 2
  const frac = cycles % 1
  const phase: Phase = frac < d ? "on" : frac < d + op.d2 ? "off" : "idle"
  const iL = phase === "on" ? op.iMin + (ripple * frac) / d : phase === "off" ? op.iPeak - (ripple * (frac - d)) / Math.max(op.d2, 1e-9) : 0
  const iSwitch = phase === "on" ? iL : 0
  const iDiode = phase === "off" ? iL : 0
  // what the inductor (buck) or the diode (boost) delivers, minus what the load takes
  const iCap = (buck ? iL : iDiode) - iOut
  const cursor = cycles * period

  const vMax = buck ? 25 : niceCeil(op.vout * 1.1)
  const iMax = niceCeil(op.iPeak * 1.1)
  const xAxis = { min: 0, max: 2 * period, ticks: [0, 0.5, 1, 1.5, 2].map((n) => n * period), format: (v: number) => sig(v, 3) }

  const caption = {
    on: buck ? "스위치 ON: 입력이 인덕터를 충전하여 전류가 상승" : "스위치 ON: 인덕터가 입력 양단에 연결되어 에너지를 저장",
    off: buck ? "스위치 OFF: 인덕터가 다이오드를 통해 환류하여 전류가 감소" : "스위치 OFF: 인덕터가 에너지를 출력 쪽으로 밀어냄",
    idle: "인덕터 전류가 이미 0으로 떨어짐: 커패시터만 부하에 전원 공급",
  }[phase]

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: React.ReactNode
  if (!op.ccm) {
    const runaway = !buck && op.vout > 4 * op.ideal
    tone = runaway ? "bad" : "warn"
    note = (
      <>
        부하 전류가 너무 작아 인덕터 전류가 매 주기마다 0으로 떨어지며 불연속 모드에 진입합니다. 출력은 더 이상{" "}
        <Tex>{`${buck ? String.raw`D \times V_{\mathrm{in}}` : String.raw`\frac{V_{\mathrm{in}}}{1 - D}`} = ${tex.si(op.ideal, "V")}`}</Tex>，대신 {formatSI(op.vout, "V")}。
        {runaway ? "피드백이 없는 Boost는 경부하일 때 출력이 계속 치솟아, 스위치와 커패시터가 파괴될 때까지 올라갑니다." : "실제 칩은 피드백으로 듀티비를 자동으로 줄여야 출력이 안정됩니다."}
      </>
    )
  } else if (!buck && d > 0.75) {
    tone = "warn"
    note = `승압 ${sig(1 / (1 - d), 2)} 배. 공식에는 손실이 빠져 있습니다: 실제 회로에서 4배 이상 승압하면 효율이 뚜렷이 떨어지고, 인덕터 전류 ${formatSI(op.iAvg, "A")} 는 출력 전류 ${formatSI(iOut, "A")}。`
  } else if (rippleRatio > 0.6) {
    tone = "warn"
    note = `리플 전류는 평균 전류의 ${percent(rippleRatio)}，지나치게 큽니다: 피크 전류가 높아 출력 리플도 커집니다. 인덕터를 키우거나 스위칭 주파수를 높이세요.`
  } else if (rippleRatio < 0.1) {
    tone = "neutral"
    note = `리플은 평균 전류의 ${percent(rippleRatio)}，매우 평탄하지만 인덕터를 너무 크게 골랐습니다: 부피, 비용, 응답 속도 모두 손해입니다.`
  } else {
    note = `리플 전류는 평균 전류의 ${percent(rippleRatio)}，보통 20%–40% 근처입니다. 인덕터를 고를 때 포화 전류는 피크 ${formatSI(op.iPeak, "A")}。`
  }

  return (
    <Lab
      title="Buck / Boost 실험대"
      hint="회로도에서 느린 동작으로 스위치의 두 상태를 다시 재생합니다. 듀티비를 조절하면 출력 전압을, 인덕터와 주파수를 조절하면 전류 리플을 확인하고, 마지막으로 부하 전류를 매우 작게 줄여 보세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => load("buck")}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Layout (340 × 212). Top rail y = 50, bottom rail y = 170.
           * Shared: source (30, 110) vertical: + (30, 80), − (30, 140);
           *         capacitor (250, 110) vertical: (250, 80), (250, 140);
           *         load (320, 110) vertical: (320, 80), (320, 140); switch node at (140, 50).
           * Buck:  switch (90, 50): (60, 50), (120, 50); inductor (190, 50): (160, 50), (220, 50);
           *        diode (140, 110) pointing up: anode (140, 140), cathode (140, 80).
           * Boost: inductor (90, 50): (60, 50), (120, 50); diode (190, 50): anode (160, 50), cathode (220, 50);
           *        switch (140, 110) vertical: (140, 80), (140, 140).
           */}
          <Schematic width={340} height={212} label={buck ? "Buck 강압 회로: 스위치, 환류 다이오드, 인덕터, 출력 커패시터와 부하" : "Boost 승압 회로: 인덕터, 접지된 스위치, 다이오드, 출력 커패시터와 부하"}>
            {buck ? (
              <>
                <Wire points={[[30, 80], [30, 50], [60, 50]]} current={iSwitch} scale={I_SCALE} />
                <Wire points={[[120, 50], [140, 50]]} current={iSwitch} scale={I_SCALE} />
                <Wire points={[[140, 50], [160, 50]]} current={iL} scale={I_SCALE} />
                <Wire points={[[220, 50], [250, 50]]} current={iL} scale={I_SCALE} />
                <Wire points={[[250, 170], [140, 170]]} current={iL} scale={I_SCALE} />
                <Wire points={[[140, 170], [30, 170], [30, 140]]} current={iSwitch} scale={I_SCALE} />
                <Wire points={[[140, 170], [140, 140]]} current={iDiode} scale={I_SCALE} />
                <Wire points={[[140, 80], [140, 50]]} current={iDiode} scale={I_SCALE} />
                <Switch x={90} y={50} closed={phase === "on"} />
                <Label x={90} y={26}>스위치</Label>
                <Inductor x={190} y={50} label="인덕터" value={formatSI(l, "H")} />
                <Diode x={140} y={110} rot={270} label="다이오드" dim={phase !== "off"} />
              </>
            ) : (
              <>
                <Wire points={[[30, 80], [30, 50], [60, 50]]} current={iL} scale={I_SCALE} />
                <Wire points={[[120, 50], [140, 50]]} current={iL} scale={I_SCALE} />
                <Wire points={[[140, 50], [140, 80]]} current={iSwitch} scale={I_SCALE} />
                <Wire points={[[140, 140], [140, 170]]} current={iSwitch} scale={I_SCALE} />
                <Wire points={[[140, 50], [160, 50]]} current={iDiode} scale={I_SCALE} />
                <Wire points={[[220, 50], [250, 50]]} current={iDiode} scale={I_SCALE} />
                <Wire points={[[250, 170], [140, 170]]} current={iDiode} scale={I_SCALE} />
                <Wire points={[[140, 170], [30, 170], [30, 140]]} current={iL} scale={I_SCALE} />
                <Inductor x={90} y={50} label="인덕터" value={formatSI(l, "H")} />
                <Switch x={140} y={110} rot={90} closed={phase === "on"} />
                <Label x={126} y={114} anchor="end">
                  스위치
                </Label>
                <Diode x={190} y={50} label="다이오드" dim={phase !== "off"} />
              </>
            )}
            <Wire points={[[250, 50], [320, 50], [320, 80]]} current={iOut} scale={I_SCALE} />
            <Wire points={[[320, 140], [320, 170], [250, 170]]} current={iOut} scale={I_SCALE} />
            <Wire points={[[250, 50], [250, 80]]} current={iCap} scale={I_SCALE} />
            <Wire points={[[250, 140], [250, 170]]} current={iCap} scale={I_SCALE} />
            <Source kind="dc" x={30} y={110} rot={90} label="입력" value={formatSI(vin, "V")} />
            <Capacitor x={250} y={110} rot={90} label="커패시터" labelSide="left" />
            <Resistor x={320} y={110} rot={90} />
            {/* placed by hand, lower than the default, so the value clears the capacitor's plates */}
            <Label x={304} y={118} anchor="end">
              부하
            </Label>
            <Label x={304} y={134} anchor="end" muted>
              {formatSI(iOut, "A")}
            </Label>
            <Junction x={140} y={50} />
            <Junction x={250} y={50} />
            <Junction x={140} y={170} />
            <Junction x={250} y={170} />
            <Label x={140} y={40} muted>
              SW
            </Label>
            <Label x={285} y={40} color={trace.voltage}>
              {formatSI(op.vout, "V")}
            </Label>
            <Label x={170} y={200} muted>
              {caption}
            </Label>
          </Schematic>
          <div className="flex min-w-0 flex-col gap-2">
            <Plot
              height={150}
              x={xAxis}
              y={{ min: 0, max: vMax, label: "전압 (V)" }}
              series={[
                { points: node, step: true, label: "스위칭 노드 SW", color: trace.voltage },
                { points: [[0, op.vout], [2 * period, op.vout]], label: "출력", color: trace.second, dashed: true, width: 1.5 },
                { points: [[0, vin], [2 * period, vin]], label: "입력", color: trace.ref, dashed: true, width: 1.5 },
              ]}
              lines={[{ x: cursor }]}
            />
            <Plot
              height={170}
              x={{ ...xAxis, label: "시간 (μs)" }}
              y={{ min: 0, max: iMax, label: "인덕터 전류 (A)" }}
              series={[
                { points: current, label: "인덕터 전류", color: trace.current },
                { points: [[0, op.iAvg], [2 * period, op.iAvg]], label: "평균값", color: trace.ref, dashed: true, width: 1.5 },
              ]}
              lines={[{ x: cursor }]}
              markers={[{ x: cursor, y: iL, color: trace.current }]}
            />
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="회로">
          <Segmented
            aria-label="회로"
            value={mode}
            onValueChange={load}
            options={[
              { value: "buck", label: "Buck 강압" },
              { value: "boost", label: "Boost 승압" },
            ]}
          />
        </ControlField>
        <SliderField label="듀티비 D" value={d} onChange={setD} min={range.d[0]} max={range.d[1]} step={0.01} format={(v) => percent(v)} />
        <SliderField label="입력 전압" value={vin} onChange={setVin} min={range.vin[0]} max={range.vin[1]} step={0.1} unit="V" />
        <SliderField label="인덕터 L" value={l} onChange={setL} min={2.2e-6} max={100e-6} log snap="E12" unit="H" />
        <SliderField label="스위칭 주파수 f" value={f} onChange={setF} min={100e3} max={2e6} log unit="Hz" />
        <SliderField label="부하 전류" value={iOut} onChange={setIOut} min={0.05} max={3} step={0.05} unit="A" color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout
          label="출력 전압"
          value={formatSI(op.vout, "V")}
          color={trace.voltage}
          sub={
            !op.ccm ? (
              `이상 공식이 준 ${formatSI(op.ideal, "V")}`
            ) : buck ? (
              <Tex>{String.raw`D \times V_{\mathrm{in}} = ${percent(d).replace("%", String.raw`\%`)} \times ${tex.si(vin, "V")}`}</Tex>
            ) : (
              <Tex>{String.raw`V_{\mathrm{in}} / (1 - D) = ${tex.si(vin, "V")} / ${tex.num(fixed(1 - d, 2))}`}</Tex>
            )
          }
        />
        <Readout label="인덕터 리플 전류 ΔI" value={formatSI(ripple, "A")} color={trace.current} sub={`평균 전류 ${formatSI(op.iAvg, "A")}`} />
        <Readout label="인덕터 피크 전류" value={formatSI(op.iPeak, "A")} />
        <Readout label="도통 모드" value={op.ccm ? "연속" : "불연속"} sub={op.ccm ? "인덕터 전류가 항상 0보다 큼" : "매 주기마다 0으로 떨어짐"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
