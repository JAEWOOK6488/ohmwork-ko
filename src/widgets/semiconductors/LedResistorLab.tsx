import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Wire, fixed, formatSI, percent, solveDiodeLoop, trace } from "@/lab"

type Hue = "red" | "green" | "blue" | "white"

/*
 * Each LED is a Shockley junction plus a little series resistance, pinned so
 * that it drops `vf` at 10 mA. Red then reads 1.76 V at 1 mA and 2.08 V at
 * 20 mA; blue / white 2.75 V and 3.15 V — the spread real parts show.
 */
const LEDS: Record<Hue, { name: string; vf: number; nVt: number; rs: number }> = {
  red: { name: "빨강", vf: 2.0, nVt: 0.05, rs: 5 },
  green: { name: "초록", vf: 2.2, nVt: 0.05, rs: 6 },
  blue: { name: "파랑", vf: 3.0, nVt: 0.07, rs: 10 },
  white: { name: "흰색", vf: 3.0, nVt: 0.07, rs: 10 },
}

/** Vf in the table above is quoted at this current; it is also the current the suggested resistor aims for. */
const I_NOM = 0.01
/** Rated continuous current of an ordinary indicator LED. */
const I_MAX = 0.02

function ledLoop(vs: number, r: number, led: { vf: number; nVt: number; rs: number }) {
  const is = I_NOM / (Math.exp((led.vf - I_NOM * led.rs) / led.nVt) - 1)
  const { vd, id } = solveDiodeLoop(vs, r + led.rs, is, led.nVt)
  return { i: id, v: vd + id * led.rs }
}

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]

/** The smallest E12 value that is not below `v` (v > 0): rounding a current-limiting resistor up is the safe direction. */
function ceilE12(v: number): number {
  const decade = 10 ** Math.floor(Math.log10(v))
  for (const d of [decade, decade * 10]) {
    for (const b of E12) {
      const c = Number((b * d).toPrecision(3))
      if (c >= v * 0.999) return c
    }
  }
  return v
}

/** Supply + resistor + LED: pick the colour, set the resistor, see the current, the glow and what the resistor burns. */
export function LedResistorLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [hue, setHue] = React.useState<Hue>("red")
  const led = LEDS[hue]

  const { i, v } = ledLoop(vs, r, led)
  const pr = i * i * r
  const headroom = vs - led.vf
  const suggested = headroom > 0 ? ceilE12(headroom / I_NOM) : null
  const over = i > I_MAX

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (over) {
    tone = "bad"
    note =
      i > 0.1
        ? `전류 ${formatSI(i, "A")}으로, 20 mA 상한의 ${fixed(i / I_MAX, 0)} 배이므로 LED가 즉시 타 버립니다. 저항을 더 큰 것으로 바꾸세요.`
        : i > 0.03
          ? `전류 ${formatSI(i, "A")}, 20 mA 상한을 크게 초과합니다. LED가 과열되어 금방 어두워지고 얼마 못 가 타 버립니다. 저항을 더 큰 것으로 바꾸세요.`
          : `전류 ${formatSI(i, "A")}, 20 mA 정격을 초과합니다. 당장 타지는 않지만 LED 발열이 늘고 수명이 짧아집니다. 저항을 한 단계 더 큰 것으로 바꾸세요.`
  } else if (i < 1e-4 && headroom <= 0) {
    tone = "warn"
    note = `전원이 ${fixed(vs, 1)} V뿐이라 이 LED의 도통 전압(약 ${fixed(led.vf, 1)} V)보다 낮아 전류가 거의 0이며 켜지지 않습니다. 저항을 아무리 작은 것으로 바꿔도 소용없습니다.`
  } else if (i < 1e-3) {
    tone = "warn"
    note = `전류가 ${formatSI(i, "A")}에 불과해 LED가 매우 어둡고, 조금이라도 밝은 환경에서는 거의 보이지 않습니다. 저항을 더 작은 것으로 바꾸세요.`
  } else if (i < 5e-3) {
    note = `전류 ${formatSI(i, "A")}: 밝다고 하기는 어렵지만 표시등으로는 충분하고 전력도 절약됩니다.`
  } else {
    tone = "good"
    note = `전류 ${formatSI(i, "A")}, 5–20 mA 범위 안에 들어 밝기가 적당합니다. LED 자체가 ${fixed(v, 2)} V를 차지하고, 저항이 나머지 ${fixed(vs - v, 2)} V。`
  }
  if (!over && i >= 1e-4 && headroom < 0.8) {
    if (tone === "good") tone = "neutral"
    note += "전원 전압과 LED 도통 전압이 너무 가까워, Vf가 조금만 달라도 전류가 크게 달라집니다. 이런 조합은 밝기를 일정하게 맞추기 어렵습니다."
  }
  if (pr > 0.25) note += `저항이 소비하는 전력 ${formatSI(pr, "W")}, 일반 1/4 W 저항도 타 버립니다.`
  else if (pr > 0.1 && !over) note += `저항이 소비하는 전력 ${formatSI(pr, "W")}, 0603 칩 저항(0.1 W)은 버티지 못하므로 한 치수 큰 패키지로 바꿔야 합니다.`

  return (
    <Lab
      title="LED 전류 제한 저항 실험대"
      hint="전원 전압과 LED 색을 바꾼 뒤 저항을 조절하세요. 전류는 20 mA 이하여야 합니다. 저항을 최소로 끌어 보세요."
      onReset={() => {
        setVs(5)
        setR(330)
        setHue("red")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: + (40,70), − (40,130).
           * Resistor (125,40): terminals (95,40) / (155,40).
           * LED (210,100) vertical: anode (210,70), cathode (210,130); its glow reaches 26 px out.
           */}
          <Schematic width={260} height={190} label="전원, 전류 제한 저항, LED 한 개가 직렬로 연결된 회로">
            <Wire points={[[40, 70], [40, 40], [95, 40]]} current={i} scale={0.02} />
            <Wire points={[[155, 40], [210, 40], [210, 70]]} current={i} scale={0.02} />
            <Wire points={[[210, 130], [210, 160], [40, 160], [40, 130]]} current={i} scale={0.02} />
            <Battery x={40} y={100} rot={90} label="전원" value={`${fixed(vs, 1)} V`} />
            <Resistor x={125} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Led x={210} y={100} rot={90} color={hue} brightness={i / I_MAX} label="LED" value={`${fixed(v, 2)} V`} labelSide="left" />
            <Label x={125} y={180} color={over ? trace.power : trace.current}>
              I = {formatSI(i, "A")}
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="전류 제한 저항에 따른 LED 전류 곡선"
            x={{ min: 10, max: 10000, log: true, label: "전류 제한 저항 (Ω)" }}
            y={{ min: 0, max: 40, label: "LED 전류 (mA)" }}
            series={[{ fn: (rx) => ledLoop(vs, rx, led).i * 1000, label: `${fixed(vs, 1)} V 전원에서${led.name}색 LED의 전류`, color: trace.current }]}
            // off-scale currents stay pinned to the top edge; the label still says the real value
            markers={[{ x: r, y: Math.min(i * 1000, 40), label: formatSI(i, "A"), color: over ? trace.power : trace.current }]}
            lines={[{ y: I_MAX * 1000, label: "상한 20 mA", color: trace.power }, ...(suggested != null ? [{ x: suggested, label: `권장 ${formatSI(suggested, "Ω")}`, color: trace.good }] : [])]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="전원 전압" value={vs} onChange={setVs} min={1.5} max={12} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="전류 제한 저항 R" value={r} onChange={setR} min={10} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="LED 색">
          <Segmented
            aria-label="LED 색"
            value={hue}
            onValueChange={setHue}
            options={[
              { value: "red", label: "빨강" },
              { value: "green", label: "초록" },
              { value: "blue", label: "파랑" },
              { value: "white", label: "흰색" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="LED 전류" value={formatSI(i, "A")} color={over ? trace.power : trace.current} />
        <Readout label="LED 양단 전압" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="밝기" value={percent(Math.min(1, i / I_MAX))} sub="20 mA를 100%로" />
        <Readout label="저항 소비 전력" value={formatSI(pr, "W")} color={trace.power} />
        <Readout label="권장 저항값" value={suggested != null ? formatSI(suggested, "Ω") : "—"} sub={suggested != null ? "10 mA 기준으로 계산하고, 표준값은 크게 취하세요" : "전원 전압이 부족해 점등되지 않음"} color={trace.good} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
