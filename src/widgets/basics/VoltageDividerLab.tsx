import * as React from "react"
import { Battery, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, SliderField, Switch, SwitchField, Tex, Wire, formatSI, parallel, percent, sig, tex, trace } from "@/lab"

/** Current that reads as "fast": the starting divider draws 167 μA unloaded and 300 μA loaded. */
const SCALE = 0.0005
/** Rating of an ordinary through-hole resistor, for the "these values are too small" warning. */
const RATED = 0.25

/**
 * Two-resistor divider with a switchable load. Unloaded: Vout = Vin·R2 / (R1 + R2).
 * Loaded: R2 is replaced by R2 ∥ RL. The plot shows the output sagging as the load gets heavier.
 */
export function VoltageDividerLab() {
  const [vin, setVin] = React.useState(5)
  const [r1, setR1] = React.useState(10000)
  const [r2, setR2] = React.useState(20000)
  const [load, setLoad] = React.useState(false)
  const [rl, setRl] = React.useState(10000)

  const ratioAt = (rLoad: number) => {
    const low = parallel(r2, rLoad)
    return low / (r1 + low)
  }
  const openRatio = r2 / (r1 + r2)
  const ratio = load ? ratioAt(rl) : openRatio
  const vOpen = vin * openRatio
  const vOut = vin * ratio
  const i1 = (vin - vOut) / r1
  const i2 = vOut / r2
  const iL = load ? vOut / rl : 0
  const drop = vOpen - vOut
  const dropShare = 1 - ratio / openRatio // openRatio > 0 because R2 ≥ 100 Ω
  const p1 = (vin - vOut) * i1
  const p2 = vOut * i2
  const hot = p1 > RATED || p2 > RATED

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: React.ReactNode
  if (!load) {
    note = (
      <>
        무부하:
        <Tex>{`V_{\\mathrm{out}} = ${tex.si(vin, "V")} \\times \\frac{${tex.si(r2, "Ω")}}{${tex.si(r1, "Ω")} + ${tex.si(r2, "Ω")}} = ${tex.si(vOpen, "V")}`}</Tex>
        . '부하 연결'을 켜고 출력이 여전히 안정적인지 보세요.
      </>
    )
  } else if (dropShare <= 0.1) {
    // RL ≥ 10·R2 always lands here (the sag is then at most 1/11); so does a small R1, whatever R2 is
    tone = "good"
    const sag = `Vout은 겨우 ${formatSI(drop, "V")}（${dropShare < 0.001 ? "0.1% 미만" : percent(dropShare, 1)}）`
    note =
      rl >= 10 * r2
        ? `부하 ${formatSI(rl, "Ω")}만 낮아지고, 부하는 R2의 ${sig(rl / r2, 2)}배인데${sag}, 거의 영향을 받지 않습니다.`
        : `${sag}. 부하는 R2의 10배 미만이지만, R1과 R2의 병렬 값은 겨우 ${formatSI(parallel(r1, r2), "Ω")}, 부하보다 훨씬 작아 버틸 수 있습니다.`
  } else if (dropShare < 0.5) {
    tone = "warn"
    note = `부하 ${formatSI(rl, "Ω")} R2와 병렬로 연결하면 겨우 ${formatSI(parallel(r2, rl), "Ω")}, Vout은 ${formatSI(vOpen, "V")}에서 ${formatSI(vOut, "V")}로 낮아져, 줄어든 양은 ${percent(dropShare)}. 부하 저항이 R2보다 10배 이상 커야 안정적입니다.`
  } else {
    tone = "bad"
    const left = 1 - dropShare
    note = `부하 ${formatSI(rl, "Ω")} 부하가 너무 무겁습니다: R2와 병렬로 연결하면 겨우 ${formatSI(parallel(r2, rl), "Ω")}, Vout은 ${formatSI(vOpen, "V")}만 남아, Vout이 ${formatSI(vOut, "V")}로 떨어져, 무부하 때의 ${percent(left, left < 0.1 ? 1 : 0)}. 이 분압기로는 그 부하를 구동할 수 없습니다.`
  }
  if (hot) {
    tone = "bad"
    note = (
      <>
        {note}또한,{p1 >= p2 ? "R1" : "R2"} 자체적으로 {formatSI(Math.max(p1, p2), "W")}을 소모하는데, 이는 일반 저항의 1/4 W를 초과합니다: 저항값을 너무 작게 잡았습니다.
      </>
    )
  }

  return (
    <Lab
      title="분압기 실험대"
      hint="먼저 R1과 R2를 조절해 Vout이 비율에 따라 어떻게 변하는지 보세요. 그다음 부하를 연결해 얼마나 낮아지는지 확인하세요."
      onReset={() => {
        setVin(5)
        setR1(10000)
        setR2(20000)
        setLoad(false)
        setRl(10000)
      }}
    >
      <LabStage>
        {/* the schematic is 320 wide, so the plot only sits beside it at full lesson width */}
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Battery (60, 120): + at (60, 90), − at (60, 150); its text is on the left.
            R1 (180, 80): 50…110.  Output node (180, 120).  R2 (180, 160): 130…190.  Ground rail y = 210.
            Switch (240, 120): 210…270.  Load (300, 160): 130…190, fed from (300, 120).
            Text left of each resistor ends at x − 16: R1 / R2 at 164, load at 284. Vout sits left of the node.
          */}
          <Schematic width={320} height={225} label="R1과 R2를 직렬로 분압하고, 출력단은 스위치를 거쳐 부하에 연결">
            <Label x={120} y={28} color={trace.current}>
              I1 = {formatSI(i1, "A")}
            </Label>
            <Wire points={[[60, 90], [60, 40], [180, 40], [180, 50]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 110], [180, 120]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 120], [180, 130]]} current={i2} scale={SCALE} />
            <Wire points={[[180, 190], [180, 210]]} current={i2} scale={SCALE} />
            <Wire points={[[180, 210], [60, 210], [60, 150]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 120], [210, 120]]} current={iL} scale={SCALE} />
            <Wire points={[[270, 120], [300, 120], [300, 130]]} current={iL} scale={SCALE} />
            <Wire points={[[300, 190], [300, 210], [180, 210]]} current={iL} scale={SCALE} />
            <Junction x={180} y={120} />
            <Junction x={180} y={210} />
            <Battery x={60} y={120} rot={90} label="Vin" value={formatSI(vin, "V")} labelSide="left" />
            <Resistor x={180} y={80} rot={90} label="R1" value={formatSI(r1, "Ω")} labelSide="left" />
            <Label x={196} y={84.5} anchor="start" color={trace.voltage}>
              전압 강하 {formatSI(vin - vOut, "V")}
            </Label>
            <Resistor x={180} y={160} rot={90} label="R2" value={formatSI(r2, "Ω")} labelSide="left" />
            <Label x={164} y={187} anchor="end" color={trace.current}>
              I2 = {formatSI(i2, "A")}
            </Label>
            <Label x={164} y={117} anchor="end" color={trace.voltage} weight={500}>
              Vout
            </Label>
            <Label x={164} y={132} anchor="end" color={trace.voltage} weight={500}>
              {formatSI(vOut, "V")}
            </Label>
            <Switch x={240} y={120} closed={load} onClick={() => setLoad((on) => !on)} ariaLabel={load ? "부하 연결 해제" : "부하 연결"} />
            <Resistor x={300} y={160} rot={90} label="부하" value={formatSI(rl, "Ω")} labelSide="left" dim={!load} />
            <Label x={284} y={187} anchor="end" color={load ? trace.current : undefined} muted={!load}>
              IL = {formatSI(iL, "A")}
            </Label>
          </Schematic>
          <Plot
            height={215}
            x={{ min: 100, max: 1e6, log: true, label: "부하 저항 (Ω)" }}
            y={{ min: 0, max: 100, label: "Vout ÷ Vin (%)", format: (y) => `${sig(y, 3)}%` }}
            series={[
              { fn: (x) => ratioAt(x) * 100, label: "부하 연결 후 출력", color: trace.voltage },
              // the unloaded level is a series, not a labelled reference line: its label would land on the "10 × R2" one
              { fn: () => openRatio * 100, label: "무부하 시 출력", color: trace.ref, dashed: true },
            ]}
            lines={[{ x: 10 * r2, label: "10 × R2" }]}
            markers={load ? [{ x: rl, y: ratio * 100, label: formatSI(vOut, "V"), color: trace.voltage }] : []}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="입력 전압 Vin" value={vin} onChange={setVin} min={1} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="위쪽 저항 R1" value={r1} onChange={setR1} min={100} max={100000} log snap="E24" unit="Ω" />
        <SliderField label="아래쪽 저항 R2" value={r2} onChange={setR2} min={100} max={100000} log snap="E24" unit="Ω" />
        <SwitchField label="부하 연결" checked={load} onChange={setLoad} hint="회로도의 스위치를 눌러도 됩니다" />
        <SliderField label="부하 저항 RL" value={rl} onChange={setRl} min={100} max={1000000} log snap="E12" unit="Ω" disabled={!load} />
      </LabControls>
      <LabReadouts>
        <Readout label="무부하 Vout" value={formatSI(vOpen, "V")} color={trace.ref} sub={`Vin의 ${percent(openRatio, 1)}`} />
        <Readout label="부하 연결 Vout" value={load ? formatSI(vOut, "V") : "부하 미연결"} color={trace.voltage} sub={load ? `Vin의 ${percent(ratio, 1)}` : undefined} />
        <Readout label="부하에 의해 끌어내려짐" value={load ? formatSI(drop, "V") : "0 V"} sub={load ? (dropShare < 0.001 ? "0.1% 미만" : `줄어든 ${percent(dropShare, 1)}`) : undefined} />
        <Readout label={<>전원 전류 <Tex>{"I_1 = I_2 + I_L"}</Tex></>} value={formatSI(i1, "A")} color={trace.current} sub={`${formatSI(i2, "A")} + ${formatSI(iL, "A")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
