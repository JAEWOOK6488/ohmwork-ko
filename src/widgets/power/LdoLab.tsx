import * as React from "react"
import {
  ControlField,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Plot,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Source,
  Tex,
  Wire,
  fixed,
  formatSI,
  percent,
  tex,
  trace,
} from "@/lab"

type Target = "3.3" | "5"
type Regulator = "ams1117" | "modern"
type Package = "sot23" | "sot223" | "to220"

/** Dropout voltage: how far the input must stay above the output. */
const DROPOUT: Record<Regulator, number> = { ams1117: 1.1, modern: 0.2 }
/** Junction-to-ambient thermal resistance in °C/W, typical order of magnitude on a small board without a heatsink. */
const THETA_JA: Record<Package, number> = { sot23: 250, sot223: 90, to220: 60 }
const AMBIENT = 25
/** Rated maximum junction temperature, and roughly where thermal shutdown trips. */
const T_RATED = 125
const T_SHUTDOWN = 150
/** Most low-dropout CMOS regulators are only rated for about 6 V at the input. */
const MODERN_VIN_MAX = 6
const VIN_MAX = 15

const temp = (t: number) => `${Math.round(t)} °C`

/** A linear regulator as a self-adjusting series resistor: output, heat, efficiency and junction temperature. */
export function LdoLab() {
  const [vin, setVin] = React.useState(12)
  const [target, setTarget] = React.useState<Target>("3.3")
  const [i, setI] = React.useState(0.5)
  const [regulator, setRegulator] = React.useState<Regulator>("ams1117")
  const [pkg, setPkg] = React.useState<Package>("sot223")

  const vset = Number(target)
  const dropout = DROPOUT[regulator]
  const vinMin = vset + dropout
  const regulating = vin >= vinMin
  // below "output + dropout" the pass element is fully on and the output just follows the input down
  const vout = regulating ? vset : Math.max(0, vin - dropout)
  const vdrop = vin - vout
  const heat = vdrop * i
  const efficiency = vout / vin
  const theta = THETA_JA[pkg]
  const tj = AMBIENT + heat * theta
  const rPass = vdrop / i

  let tone: "good" | "warn" | "bad" = "good"
  let note: string
  if (regulator === "modern" && vin > MODERN_VIN_MAX) {
    tone = "bad"
    note = `대부분의 저드롭아웃 CMOS LDO는 입력 내압이 고작 ${MODERN_VIN_MAX} V 정도이며, ${formatSI(vin, "V")}를 연결하면 곧바로 파손됩니다. 입력 전압이 높을 때는 내압이 충분한 모델을 고르거나 DC-DC로 먼저 한 단계 낮추세요.`
  } else if (!regulating) {
    tone = "warn"
    note = `입력 ${formatSI(vin, "V")} 보다 낮으면 「출력 + 드롭아웃 전압」 = ${formatSI(vinMin, "V")}. 조정 소자를 최대로 열어도 부족해 출력이 ${formatSI(vout, "V")}로 떨어지고, 입력이 변하면 출력도 따라 변해 전압 안정화가 실패합니다.`
  } else if (tj > T_SHUTDOWN) {
    tone = "bad"
    note = `발열 ${formatSI(heat, "W")}，열저항으로 계산한 접합 온도는 ${temp(tj)}에 이릅니다. 실제 칩은 ${T_SHUTDOWN} °C 부근에서 과열 보호가 작동해 출력을 차단하고, 식은 뒤 다시 켜져 회로가 반복 재시작합니다. 입력 전압을 낮추거나 DC-DC로 바꾸세요.`
  } else if (tj > T_RATED) {
    tone = "warn"
    note = `접합 온도 약 ${temp(tj)}，이는 허용 상한 ${T_RATED} °C를 초과하여, 조금만 더 뜨거워져도 과열 보호가 작동합니다. 방열이 더 좋은 패키지를 쓰거나 구리 면적을 넓히거나 전압 강하를 줄이세요.`
  } else {
    note = `발열 ${formatSI(heat, "W")}，접합 온도 약 ${temp(tj)}이므로 장기간 작동할 수 있습니다. 효율 ${percent(efficiency)}：입력 1 W 중 ${fixed(1 - efficiency, 2)} W가 열로 변합니다.`
  }

  return (
    <Lab
      title="선형 레귤레이터 실험대"
      hint="초기 상태는 12 V를 3.3 V로 낮추고 부하 0.5 A입니다. 입력 전압을 낮추면서 발열과 접합 온도 변화를 관찰하고, 출력보다 더 낮게도 내려 보세요."
      onReset={() => {
        setVin(12)
        setTarget("3.3")
        setI(0.5)
        setRegulator("ams1117")
        setPkg("sot223")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Layout (280 × 190). Top rail y = 50, bottom rail y = 170.
           * Source (40, 110) vertical: + (40, 80), − (40, 140).
           * Pass element (150, 50) horizontal: (120, 50), (180, 50).
           * Load (250, 110) vertical: (250, 80), (250, 140).
           */}
          <Schematic width={280} height={190} label="입력 전원은 자동으로 조절되는 직렬 저항(조정 소자)을 거쳐 부하에 전원을 공급합니다">
            <Wire points={[[40, 80], [40, 50], [120, 50]]} current={i} scale={1} />
            <Wire points={[[180, 50], [250, 50], [250, 80]]} current={i} scale={1} />
            <Wire points={[[250, 140], [250, 170], [40, 170], [40, 140]]} current={i} scale={1} />
            <Source kind="dc" x={40} y={110} rot={90} label="입력" value={formatSI(vin, "V")} />
            <Resistor variable x={150} y={50} color={tj > T_RATED ? trace.power : undefined} />
            <Label x={150} y={24}>조정 소자</Label>
            <Label x={150} y={80} muted>
              전압 강하 {formatSI(vdrop, "V")}
            </Label>
            <Label x={150} y={96} color={trace.power}>
              발열 {formatSI(heat, "W")}
            </Label>
            <Label x={215} y={38} color={trace.voltage}>
              {formatSI(vout, "V")}
            </Label>
            <Resistor x={250} y={110} rot={90} label="부하" value={formatSI(i, "A")} labelSide="left" />
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: VIN_MAX, label: "입력 전압 (V)" }}
            y={{ min: 0, max: 6.5, label: "출력 전압 (V)" }}
            series={[
              // stops short of the top band, where the "最低输入" label sits
              { points: [[0, 0], [5.5, 5.5]], label: "출력 = 입력", color: trace.ref, dashed: true, width: 1.5 },
              { points: [[0, 0], [dropout, 0], [vinMin, vset], [VIN_MAX, vset]], label: "레귤레이터의 출력", color: trace.voltage },
            ]}
            lines={[{ x: vinMin, label: `최저 입력 ${formatSI(vinMin, "V")}` }]}
            markers={[{ x: vin, y: vout, label: formatSI(vout, "V"), color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="입력 전압" value={vin} onChange={setVin} min={2} max={VIN_MAX} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="부하 전류" value={i} onChange={setI} min={0.01} max={1} step={0.01} unit="A" color={trace.current} />
        <ControlField label="출력 전압">
          <Segmented
            aria-label="출력 전압"
            value={target}
            onValueChange={setTarget}
            options={[
              { value: "3.3", label: "3.3 V" },
              { value: "5", label: "5 V" },
            ]}
          />
        </ControlField>
        <ControlField label="레귤레이터의 드롭아웃 전압">
          <Segmented
            aria-label="레귤레이터의 드롭아웃 전압"
            value={regulator}
            onValueChange={setRegulator}
            options={[
              { value: "ams1117", label: "AMS1117 약 1.1 V" },
              { value: "modern", label: "신형 LDO 약 0.2 V" },
            ]}
          />
        </ControlField>
        <ControlField label="패키지(열저항은 대략적인 크기)">
          <Segmented
            aria-label="패키지"
            value={pkg}
            onValueChange={setPkg}
            options={[
              { value: "sot23", label: "SOT-23" },
              { value: "sot223", label: "SOT-223" },
              { value: "to220", label: "TO-220" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="출력 전압" value={formatSI(vout, "V")} color={trace.voltage} />
        <Readout label={<>발열 <Tex>{String.raw`(V_{\mathrm{in}} - V_{\mathrm{out}}) \times I`}</Tex></>} value={formatSI(heat, "W")} color={trace.power} sub={`조정 소자 등가 ${formatSI(rPass, "Ω")}`} />
        <Readout label={<>효율 <Tex>{String.raw`\approx V_{\mathrm{out}} / V_{\mathrm{in}}`}</Tex></>} value={percent(efficiency, 1)} />
        <Readout label="접합 온도 추정" value={temp(tj)} sub={<Tex>{`${AMBIENT}\\,{}^{\\circ}\\mathrm{C} + ${tex.si(heat, "W")} \\times ${theta}\\,{}^{\\circ}\\mathrm{C/W}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
