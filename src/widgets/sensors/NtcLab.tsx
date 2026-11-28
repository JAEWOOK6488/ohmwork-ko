import * as React from "react"
import { Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Wire, fixed, formatSI, sig, trace } from "@/lab"

/** The classic part: 10 kΩ at 25 °C, B = 3950 K. */
const R25 = 10_000
const B = 3950
const T25 = 298.15
const VCC = 3.3
/** 12-bit ADC referenced to the same 3.3 V. */
const LEVELS = 4096

const T_MIN = -20
const T_MAX = 100

/** NTC resistance at `tc` °C, from the B-parameter equation. */
const ntc = (tc: number) => R25 * Math.exp(B * (1 / (tc + 273.15) - 1 / T25))
/** Temperature in °C at which the NTC has resistance `r`: the same equation, inverted. */
const tempOf = (r: number) => 1 / (1 / T25 + Math.log(r / R25) / B) - 273.15
/** Divider output: NTC on top, fixed resistor to ground, so the voltage rises with temperature. */
const divider = (tc: number, rf: number) => (VCC * rf) / (ntc(tc) + rf)

const R_COLOR = trace.second

/**
 * NTC thermistor in a divider: the B equation, the S-shaped output, and why
 * the fixed resistor should match the NTC near the temperature you care about.
 */
export function NtcLab() {
  const [temp, setTemp] = React.useState(25)
  const [rf, setRf] = React.useState(10_000)

  const r = ntc(temp)
  const v = divider(temp, rf)
  const i = VCC / (r + rf)
  const code = Math.min(LEVELS - 1, Math.floor((v / VCC) * LEVELS))
  // what the firmware does: code → resistance → temperature
  const rBack = rf * (LEVELS / Math.max(code, 1) - 1)
  const tBack = tempOf(rBack)
  // slope of the output here, in volts per °C, then in ADC codes per °C
  const tk = temp + 273.15
  const slope = (VCC * rf * r * (B / (tk * tk))) / (r + rf) ** 2
  const codesPerDeg = slope / (VCC / LEVELS)
  const selfHeat = i * i * r
  // the temperature where the NTC equals the fixed resistor (output = half the supply)
  const tEqual = tempOf(rf)

  // one way of printing the sensitivity, so the readout and the sentence below always agree
  const perDeg = codesPerDeg >= 10 ? fixed(codesPerDeg, 0) : sig(codesPerDeg, 2)
  const hot = selfHeat > 0.5e-3
  const tone = codesPerDeg < 10 || hot ? "warn" : codesPerDeg >= 30 ? "good" : "neutral"
  const main =
    codesPerDeg >= 30
      ? `이 구간이 가장 민감합니다: 온도가 1 °C 변하면 ADC 읽값이 ${perDeg} 코드 변하고, 분해능은 약 ${sig(1 / codesPerDeg, 2)} °C。`
      : codesPerDeg >= 10
        ? `온도가 1 °C 변하면 읽값이 ${perDeg} 코드 변하므로 충분합니다. 「NTC = R」인 온도(${fixed(tEqual, 0)} °C)에서 멀어질수록 곡선이 완만해집니다.`
        : `이 지점에서 곡선이 이미 완만해졌습니다: 1 °C는 ${perDeg} 코드에만 대응하고, 분해능은 약 ${sig(1 / codesPerDeg, 2)} °C로 떨어집니다. 이 온도 근처에서 세밀하게 측정하려면 고정 저항을 이 순간의 NTC 저항값(${formatSI(r, "Ω")})에 가깝게 바꿔야 합니다.`
  const heat = hot ? `또한 NTC 자체가 소모하는 ${formatSI(selfHeat, "W")}: 고정 저항이 너무 작으면 전류가 커지고, 자기 발열이 읽값을 높입니다.` : ""

  return (
    <Lab
      title="NTC 온도 측정 실습대"
      hint="온도를 끌어 보며 저항값과 분압 출력이 어떻게 변하는지 보세요. 그다음 고정 저항 R을 바꿔서, S자 곡선이 가장 가파른 구간이 어디로 옮겨가는지 보세요."
      onReset={() => {
        setTemp(25)
        setRf(10_000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Layout (190 × 228), everything on the line x = 70:
            rail (70, 34) · NTC centre (70, 70), terminals (70, 40) / (70, 100) · node (70, 120)
            fixed R centre (70, 170), terminals (70, 140) / (70, 200) · ground at (70, 200)
            output wire (70, 120) → port (130, 120); part labels on the left, output on the right.
          */}
          <Schematic width={190} height={228} label="NTC가 위, 고정 저항이 아래인 분압 회로이며, 중점은 ADC에 연결됩니다">
            <Rail x={70} y={34} label="3.3 V" />
            <Wire points={[[70, 34], [70, 40]]} current={i} scale={0.002} />
            <Resistor x={70} y={70} rot={90} label="NTC" value={formatSI(r, "Ω")} labelSide="left" color={R_COLOR} />
            {/* thermistor mark: a slanted line with a flat tail */}
            <path d="M60 81L82 59H89" stroke={R_COLOR} />
            <Wire points={[[70, 100], [70, 140]]} current={i} scale={0.002} />
            <Wire points={[[70, 120], [130, 120]]} />
            <Junction x={70} y={120} />
            <Port x={130} y={120} label="ADC" />
            <Label x={102} y={111} color={trace.voltage}>
              {fixed(v, 2)} V
            </Label>
            <Resistor x={70} y={170} rot={90} label="R" value={formatSI(rf, "Ω")} labelSide="left" />
            <Ground x={70} y={200} />
          </Schematic>
          <div className="grid min-w-0 gap-3">
            <Plot
              height={180}
              x={{ min: T_MIN, max: T_MAX, label: "온도 (°C)" }}
              y={{ min: 300, max: 300_000, log: true, label: "저항 (Ω)" }}
              series={[
                { fn: ntc, label: "NTC 저항 (세로축은 로그)", color: R_COLOR },
                { fn: () => rf, label: "고정 저항 R", color: trace.ref, dashed: true },
              ]}
              markers={[{ x: temp, y: r, label: formatSI(r, "Ω"), color: R_COLOR }]}
            />
            <Plot
              height={180}
              x={{ min: T_MIN, max: T_MAX, label: "온도 (°C)" }}
              y={{ min: 0, max: VCC, ticks: [0, 1, 2, 3], label: "분압 출력 (V)" }}
              series={[{ fn: (t) => divider(t, rf), label: "분압 출력", color: trace.voltage }]}
              lines={[{ x: tEqual, label: "NTC = R" }]}
              markers={[{ x: temp, y: v, label: `${fixed(v, 2)} V`, color: trace.voltage }]}
            />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="온도" value={temp} onChange={setTemp} min={T_MIN} max={T_MAX} step={1} format={(t) => `${fixed(t, 0)} °C`} />
        <SliderField label="고정 저항 R" value={rf} onChange={setRf} min={1000} max={100_000} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="NTC 저항" value={formatSI(r, "Ω")} color={R_COLOR} />
        <Readout label="분압 출력" value={`${fixed(v, 3)} V`} color={trace.voltage} />
        <Readout label="ADC 읽값 (12비트)" value={String(code)} sub={`역산 온도 ${fixed(tBack, 2)} °C`} />
        <Readout label="여기서의 감도" value={`${perDeg} 코드/°C`} sub={`1 코드 ≈ ${sig(1 / codesPerDeg, 2)} °C`} />
        <Readout label="NTC 자체 발열 전력" value={formatSI(selfHeat, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>
        {main}
        {heat}
      </LabNote>
    </Lab>
  )
}
