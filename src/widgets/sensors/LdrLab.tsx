import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Arrow, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, OpAmp, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Wire, fixed, formatSI, sig, trace } from "@/lab"

const VCC = 3.3
/** Fixed resistor on top of the divider. */
const R_TOP = 10_000
/**
 * Photoresistor as a power law, R = R10 · (E / 10 lx)^−γ: 15 kΩ at 10 lx, γ = 0.6.
 * Roughly a GL5528-class part; real ones vary a lot from piece to piece.
 */
const R_AT_10LX = 15_000
const GAMMA = 0.6
const ldr = (lux: number) => R_AT_10LX * (lux / 10) ** -GAMMA
const divider = (lux: number) => (VCC * ldr(lux)) / (ldr(lux) + R_TOP)

const LUX_MIN = 0.1
const LUX_MAX = 100_000
const LIGHT = catVar("amber")

function scene(lux: number) {
  if (lux < 1) return "달빛 아래"
  if (lux < 50) return "황혼 또는 가로등 아래"
  if (lux < 1000) return "실내 조명"
  if (lux < 20_000) return "흐린 날 실외"
  return "맑은 날 햇빛 아래"
}

/**
 * Photoresistor + divider + comparator: a dusk switch. Light sets the divider
 * voltage; when it climbs above the threshold the comparator turns the lamp on.
 */
export function LdrLab() {
  const [lux, setLux] = React.useState(200)
  const [vth, setVth] = React.useState(1.65)

  const r = ldr(lux)
  const v = divider(lux)
  const iDivider = VCC / (r + R_TOP)
  const lampOn = v > vth
  // the illuminance at which the divider output equals the threshold
  const rSwitch = (R_TOP * vth) / (VCC - vth)
  const luxSwitch = 10 * (rSwitch / R_AT_10LX) ** (-1 / GAMMA)
  const margin = Math.abs(v - vth)
  const twitchy = margin < 0.05

  const tone = twitchy ? "warn" : lampOn ? "good" : "neutral"
  const note = twitchy
    ? `분압 출력이 임계값과 단지 ${fixed(margin * 1000, 0)} mV에 불과해, 약간의 노이즈나 구름 그림자만으로도 램프가 깜빡입니다. 실제 회로에는 비교기에 약간의 히스테리시스를 넣어야 합니다.`
    : lampOn
      ? `${scene(lux)}（${sig(lux)} lx): 포토레지스터 저항이 ${formatSI(r, "Ω")}, 분압 출력 ${fixed(v, 2)} V로 임계값을 넘어, 비교기 출력이 high가 되어 램프가 켜졌습니다.`
      : `${scene(lux)}（${sig(lux)} lx): 포토레지스터 저항은 ${formatSI(r, "Ω")}, 분압 출력 ${fixed(v, 2)} V로 임계값보다 낮아 램프가 켜지지 않습니다. 조도가 약 ${sig(luxSwitch, 2)} lx 이하로 떨어져야 램프가 켜집니다.`

  return (
    <Lab
      title="어두워지면 자동으로 불 켜기"
      hint="조도를 어두운 쪽으로 끌어 보세요. 분압 출력이 임계값을 넘으면 불이 켜집니다. 광저항의 저항값은 거듭제곱 법칙으로 근사해 계산합니다(10 lx에서 15 kΩ, γ = 0.6). 실제 부품은 개체 차이가 매우 큽니다."
      onReset={() => {
        setLux(200)
        setVth(1.65)
      }}
    >
      <LabStage>
        <div className="grid gap-4">
          {/*
            Layout (340 × 216).
            Divider on x = 80: rail (80, 40) · R centre (80, 70), terminals (80, 40) / (80, 100)
              · node (80, 110) · LDR centre (80, 150), terminals (80, 120) / (80, 180) · ground (80, 180).
            Comparator centre (200, 124): + input (160, 110), − input (160, 138), output (244, 124).
            Threshold: (160, 138) → (140, 138) → port (140, 166), label below it.
            Output: (244, 124) → 330 Ω centre (280, 124), terminals (250, 124) / (310, 124)
              → LED centre (310, 160), terminals (310, 130) / (310, 190) → ground (310, 190).
          */}
          <Schematic width={340} height={216} label="광저항 분압을 비교기의 비반전 입력단에 연결하고, 비교기 출력으로 LED 하나를 켭니다">
            <Rail x={80} y={40} label="3.3 V" />
            <Resistor x={80} y={70} rot={90} label="R" value="10 kΩ" labelSide="left" />
            <Wire points={[[80, 100], [80, 120]]} current={iDivider} scale={0.0004} />
            <Wire points={[[80, 110], [160, 110]]} />
            <Junction x={80} y={110} />
            <Label x={120} y={102} color={trace.voltage}>
              {fixed(v, 2)} V
            </Label>
            <Resistor x={80} y={150} rot={90} label="광저항" value={formatSI(r, "Ω")} labelSide="left" color={LIGHT} />
            <Arrow from={[112, 132]} to={[98, 146]} color={LIGHT} />
            <Arrow from={[112, 148]} to={[98, 162]} color={LIGHT} />
            <Ground x={80} y={180} />

            <OpAmp x={200} y={124} plusOnTop label="비교기" />
            <Wire points={[[160, 138], [140, 138], [140, 166]]} />
            <Port x={140} y={166} side="bottom" label={`임계값 ${fixed(vth, 2)} V`} color={trace.good} />

            <Wire points={[[244, 124], [250, 124]]} current={lampOn ? 0.004 : 0} scale={0.005} />
            <Resistor x={280} y={124} value="330 Ω" />
            <Wire points={[[310, 124], [310, 130]]} current={lampOn ? 0.004 : 0} scale={0.005} />
            <Led x={310} y={160} rot={90} color="amber" brightness={lampOn ? 1 : 0} label="램프" labelSide="left" />
            <Ground x={310} y={190} />
          </Schematic>
          <Plot
            height={200}
            x={{ min: LUX_MIN, max: LUX_MAX, log: true, label: "조도 (lx)" }}
            y={{ min: 0, max: VCC, ticks: [0, 1, 2, 3], label: "분압 출력 (V)" }}
            series={[{ fn: divider, label: "분압 출력: 어두울수록 높음", color: trace.voltage }]}
            lines={[
              { y: vth, label: "임계값", color: trace.good },
              { x: luxSwitch, label: "점등점" },
            ]}
            markers={[{ x: lux, y: v, label: `${fixed(v, 2)} V`, color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="조도" value={lux} onChange={setLux} min={LUX_MIN} max={LUX_MAX} log format={(e) => `${sig(e)} lx`} color={LIGHT} />
        <SliderField label="비교기 임계값" value={vth} onChange={setVth} min={0.3} max={3} step={0.05} format={(x) => `${fixed(x, 2)} V`} color={trace.good} />
      </LabControls>
      <LabReadouts>
        <Readout label="광저항" value={formatSI(r, "Ω")} color={LIGHT} />
        <Readout label="분압 출력" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="점등 조도" value={`약 ${sig(luxSwitch, 2)} lx`} sub="이보다 낮으면 불을 켭니다" />
        <Readout label="램프" value={lampOn ? "켜짐" : "꺼짐"} sub={lampOn ? "비교기 출력 높음" : "비교기 출력 낮음"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
