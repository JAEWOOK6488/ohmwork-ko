import * as React from "react"
import { Bjt, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Tex, Wire, clamp, fixed, formatSI, sig, tex, trace } from "@/lab"

/*
 * NPN low-side switch, the hand-calculation model: Vbe is a fixed 0.7 V once
 * the base conducts, Ic = β·Ib until the load cannot give more, and a
 * saturated transistor keeps 0.2 V across collector–emitter.
 */
const VCC = 12
/** A 12 V, 100 mA lamp treated as a plain resistor. */
const R_LOAD = 120
const VBE = 0.7
const VCE_SAT = 0.2
const IC_SAT = (VCC - VCE_SAT) / R_LOAD
/** SOT-23 S8050. */
const P_MAX = 0.3

/** Any real current gets at least a crawl of dots, so "base flows, collector flows" always reads together. */
const flow = (i: number, scale: number) => (i > 1e-9 ? Math.max(i, scale * 0.005) : 0)

/** A 3.3 V pin switches a 12 V lamp through an NPN transistor: choose the base resistor, watch cutoff / active / saturation. */
export function BjtSwitchLab() {
  const [vin, setVin] = React.useState(3.3)
  const [rb, setRb] = React.useState(270)
  const [beta, setBeta] = React.useState(200)

  const ib = Math.max(0, (vin - VBE) / rb)
  const ic = Math.min(beta * ib, IC_SAT)
  const vce = VCC - ic * R_LOAD
  const pq = vce * ic + (ib > 0 ? VBE * ib : 0)
  const region = ib <= 0 ? "cutoff" : beta * ib < IC_SAT ? "active" : "saturated"
  /** How many times the base current exceeds the bare minimum for saturation. */
  const overdrive = (beta * ib) / IC_SAT
  const brightness = (ic / IC_SAT) ** 2

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: React.ReactNode
  if (region === "cutoff") {
    note = `차단: 제어 전압이 0.7 V를 넘지 않아 베이스 전류가 없고, 따라서 컬렉터 전류도 없습니다. 트랜지스터는 끊어진 스위치처럼 작동해, 12 V 전압이 전부 걸리고 램프는 켜지지 않습니다.`
  } else if (region === "active") {
    tone = pq > P_MAX * 0.5 ? "bad" : "warn"
    note = (
      <>
        증폭 영역:<Tex>{String.raw`I_C = \beta I_B = ${beta} \times ${tex.si(ib, "A")} = ${tex.si(ic, "A")}`}</Tex>, 램프가 완전히 켜지지 않았습니다. 트랜지스터가 스스로 {fixed(vce, 1)} V를 떠안아 발열 {formatSI(pq, "W")}
        {pq > P_MAX * 0.5 ? ", 칩형 S8050의 상한은 300 mW뿐" : ""}. 스위치로 쓸 때는 이 상태를 피해야 합니다: 베이스 저항을 줄이세요.
      </>
    )
  } else if (overdrive < 2) {
    tone = "warn"
    note = `정확히 포화 상태: 베이스 전류가 최소 요구치보다 ${fixed((overdrive - 1) * 100, 0)}% 많을 뿐입니다. β가 더 작은 트랜지스터로 바꾸거나 환경이 조금 추워지면 증폭 영역으로 되돌아갑니다. 베이스 저항을 더 줄여야 합니다.`
  } else if (ib > 0.02) {
    tone = "warn"
    note = `포화되었지만 베이스 전류는 ${formatSI(ib, "A")}, 대부분의 마이크로컨트롤러 핀은 이만큼 공급할 수 없습니다(보통 20 mA 이하). 베이스 저항을 이렇게 작게 할 필요는 없습니다.`
  } else if (ic / ib > 30) {
    note = (
      <>
        포화 상태이지만 여유가 크지 않습니다:<Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>. β는 {beta} 인 이 트랜지스터는 문제없지만, β가 {sig(ic / ib, 2)} 미만인 것으로 바꾸면 증폭 영역으로 되돌아갑니다. 경험상 과구동 비율을{" "}
        <Tex>{"I_C / I_B"}</Tex> 10–20 수준으로 낮추세요.
      </>
    )
  } else {
    tone = "good"
    note = (
      <>
        깊은 포화:<Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>, 베이스 전류가 최소 요구치의 {sig(overdrive, 2)} 배라서, β가 50뿐인 트랜지스터로 바꿔도 여전히 켜집니다. Vce는 겨우 {fixed(vce, 1)} V에 불과해 램프가 완전히 켜지고, 트랜지스터의 소비 전력은 겨우 {formatSI(pq, "W")}。
      </>
    )
  }

  // the plot is log–log: keep the operating point on the frame even when the currents are tiny or zero
  const markX = clamp(ib * 1000, 0.001, 100)
  const markY = clamp(ic * 1000, 0.1, 1000)

  return (
    <Lab
      title="트랜지스터 스위치 실험대"
      hint="3.3 V 핀이 NPN 트랜지스터를 통해 12 V, 약 100 mA 램프를 제어합니다. 베이스 저항을 점점 키워 램프가 언제 어두워지는지 보고, β를 낮춰 보세요."
      onReset={() => {
        setVin(3.3)
        setRb(270)
        setBeta(200)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (40,130) → Rb (110,130): terminals (80,130) / (140,130) → base (160,130).
           * NPN (190,130): collector (204,100), emitter (204,160).
           * Lamp (204,70) vertical: terminals (204,40) / (204,100). Rail at (204,30), ground at (204,172).
           */}
          <Schematic width={300} height={196} label="마이크로컨트롤러 핀이 베이스 저항을 거쳐 NPN 트랜지스터를 구동하고, 트랜지스터는 램프와 접지 사이에서 스위치 역할을 합니다">
            <Wire points={[[40, 130], [80, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[140, 130], [160, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[204, 30], [204, 40]]} current={flow(ic, 0.03)} scale={0.03} />
            <Wire points={[[204, 160], [204, 172]]} current={flow(ic + ib, 0.03)} scale={0.03} />
            <Rail x={204} y={30} label="12 V" />
            <Lamp x={204} y={70} rot={90} brightness={brightness} label="램프" />
            <Bjt x={190} y={130} label="S8050" value={`Vce ${fixed(vce, 1)} V`} color={region === "active" && pq > P_MAX * 0.5 ? trace.power : undefined} />
            <Ground x={204} y={172} />
            <Resistor x={110} y={130} label="Rb" value={formatSI(rb, "Ω")} />
            <Port x={40} y={130} label={`${fixed(vin, 2)} V`} side="bottom" color={trace.voltage} />
            <Label x={40} y={117} muted>
              핀
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="컬렉터 전류는 베이스 전류에 따라 변합니다: 먼저 β배로 증가하다가 부하에 의해 상한에 묶입니다"
              x={{ min: 0.001, max: 100, log: true, format: (v) => sig(v, 2), label: "베이스 전류 Ib (mA)" }}
              y={{ min: 0.1, max: 1000, log: true, format: (v) => sig(v, 3), label: "컬렉터 전류 Ic (mA)" }}
              series={[{ fn: (x) => Math.min(beta * x, IC_SAT * 1000), label: `Ic = ${beta} × Ib, ${formatSI(IC_SAT, "A")}에서 고정`, color: trace.current }]}
              markers={[{ x: markX, y: markY, label: region === "cutoff" ? "차단" : formatSI(ic, "A"), color: trace.current }]}
              lines={[{ x: (IC_SAT * 1000) / 10, label: "Ib = Ic ÷ 10", color: trace.good }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">두 축은 모두 로그 눈금이며, 한 칸은 10배입니다. 빗금 구간은 증폭 영역, 평탄 구간은 포화 영역입니다.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="핀 출력 전압" value={vin} onChange={setVin} min={0} max={3.3} step={0.05} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
        <SliderField label="베이스 저항 Rb" value={rb} onChange={setRb} min={100} max={1e6} log snap="E12" unit="Ω" />
        <SliderField label="전류 증폭률 β" value={beta} onChange={setBeta} min={50} max={400} step={10} format={(v) => String(v)} />
      </LabControls>
      <LabReadouts>
        <Readout label="동작 영역" value={region === "cutoff" ? "차단" : region === "active" ? "증폭" : "포화"} />
        <Readout label="베이스 전류 Ib" value={formatSI(ib, "A")} color={trace.current} />
        <Readout label="컬렉터 전류 Ic" value={formatSI(ic, "A")} color={trace.current} />
        <Readout label="Vce" value={`${fixed(vce, 2)} V`} color={trace.voltage} />
        <Readout label="트랜지스터 소비 전력" value={formatSI(pq, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
