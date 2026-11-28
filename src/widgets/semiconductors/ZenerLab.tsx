import * as React from "react"
import { Battery, Diode, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Port, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, fixed, formatSI, solveDiodeLoop, trace } from "@/lab"

/*
 * A 5.1 V, 0.5 W zener (BZX55C5V1 class) in breakdown: an exponential knee
 * that passes 5 mA at 5.1 V and gains a decade every 0.23 V, i.e. about 20 Ω
 * of dynamic resistance at 5 mA, 100 Ω at 1 mA. Low-voltage zeners really are
 * this soft.
 */
const VZ = 5.1
const SLOPE = 0.1
const IS_Z = 5e-3 * Math.exp(-VZ / SLOPE)
const P_MAX = 0.5

/** Series resistor + zener, with an optional load across the zener. Thevenin turns it into "a source behind a resistor feeds a diode". */
function regulate(vin: number, r: number, rl: number | null) {
  const vth = rl == null ? vin : (vin * rl) / (r + rl)
  const rth = rl == null ? r : (r * rl) / (r + rl)
  const { vd, id } = solveDiodeLoop(vth, rth, IS_Z, SLOPE)
  return { vout: vd, iz: id, il: rl == null ? 0 : vd / rl, ir: (vin - vd) / r, open: vth }
}

/** The shunt regulator everyone builds first: output follows the input up to 5.1 V, then holds — as long as the zener keeps some current. */
export function ZenerLab() {
  const [vin, setVin] = React.useState(9)
  const [r, setR] = React.useState(330)
  const [loaded, setLoaded] = React.useState(false)
  const [rl, setRl] = React.useState(1000)
  const load = loaded ? rl : null

  const { vout, iz, il, ir, open } = regulate(vin, r, load)
  const pz = vout * iz
  const hot = pz > P_MAX
  const regulating = iz >= 1e-3

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (hot) {
    tone = "bad"
    note = `제너 다이오드가 소비하는 전력은 ${formatSI(pz, "W")}, 정격 0.5 W를 넘으면 타 버립니다. 직렬 저항이 너무 작으니 키우세요.`
  } else if (regulating) {
    tone = "good"
    note = `제너 다이오드가 항복하여 도통하면서 출력을 ${fixed(vout, 2)} V로 고정하고, 남는 ${fixed(vin - vout, 2)} V는 직렬 저항에 걸립니다. 저항이 공급하는 전류는 ${formatSI(ir, "A")}${loaded ? `, 부하가 가져가는 전류는 ${formatSI(il, "A")}, 나머지 ${formatSI(iz, "A")} 가 제너 다이오드에 흐릅니다.` : ", 전부 제너 다이오드에 흐릅니다."}`
  } else if (loaded && vin > VZ && open < VZ + 0.2) {
    tone = "warn"
    note = `부하가 요구하는 전류가 너무 많습니다: 직렬 저항과 부하가 나눈 뒤 남는 전압은 ${fixed(open, 2)} V뿐이라 제너 다이오드가 충분한 전류를 받지 못합니다(겨우 ${formatSI(iz, "A")})이라 전압을 잡지 못하고, 출력이 ${fixed(vout, 2)} V로 떨어집니다. 직렬 저항을 줄이거나 부하를 줄이세요.`
  } else if (vin > VZ) {
    tone = "warn"
    note = `제너 다이오드에는 ${formatSI(iz, "A")}, 아직 항복 곡선의 꺾이는 구간이라 출력(${fixed(vout, 2)} V)이 입력을 따라 흔들립니다. 보통 1 mA 이상으로 유지해야 합니다.`
  } else {
    note = `입력이 5.1 V에 못 미치면 제너 다이오드가 항복하지 않아 거의 도통하지 않고, 출력은${loaded ? "직렬 저항과 부하의 분압으로 결정됩니다" : "입력을 따라갑니다"}。`
  }

  return (
    <Lab
      title="제너 다이오드 실험대"
      hint="입력 전압을 0부터 올리면서 출력이 5.1 V 부근에서 '눌려' 고정되는지 확인해 보세요. 부하를 연결한 뒤 부하 저항을 줄여 보세요."
      onReset={() => {
        setVin(9)
        setR(330)
        setLoaded(false)
        setRl(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,110) vertical: + (40,80), − (40,140).
           * Resistor R (120,50): terminals (90,50) / (150,50).
           * Output node (200,50). Zener (200,110) pointing up: cathode (200,80), anode (200,140).
           * Load (270,110) vertical: terminals (270,80) / (270,140). Return wire along y = 170.
           */}
          <Schematic width={320} height={190} label="입력 전원은 직렬 저항을 거쳐 제너 다이오드에 연결되고, 부하는 제너 다이오드 양단에 병렬로 연결됩니다">
            <Wire points={[[40, 80], [40, 50], [90, 50]]} current={ir} scale={0.03} />
            <Wire points={[[150, 50], [200, 50]]} current={ir} scale={0.03} />
            <Wire points={[[200, 50], [200, 80]]} current={iz} scale={0.03} />
            <Wire points={[[200, 140], [200, 170]]} current={iz} scale={0.03} />
            <Wire points={[[200, 170], [40, 170], [40, 140]]} current={ir} scale={0.03} />
            {loaded ? (
              <>
                <Wire points={[[200, 50], [270, 50], [270, 80]]} current={il} scale={0.03} />
                <Wire points={[[270, 140], [270, 170], [200, 170]]} current={il} scale={0.03} />
                <Resistor x={270} y={110} rot={90} label="부하" value={formatSI(rl, "Ω")} labelSide="left" />
              </>
            ) : (
              <>
                <Wire points={[[200, 50], [270, 50]]} />
                <Port x={270} y={50} />
              </>
            )}
            <Junction x={200} y={50} />
            <Junction x={200} y={170} />
            <Battery x={40} y={110} rot={90} label="입력" value={`${fixed(vin, 1)} V`} />
            <Resistor x={120} y={50} label="R" value={formatSI(r, "Ω")} />
            <Diode x={200} y={110} rot={270} variant="zener" label="제너 다이오드" value="5.1 V" labelSide="left" color={hot ? trace.power : undefined} />
            <Label x={236} y={36} color={trace.voltage}>
              출력 {fixed(vout, 2)} V
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="입력 전압에 따른 출력 전압 곡선"
            x={{ min: 0, max: 15, label: "입력 전압 (V)" }}
            y={{ min: 0, max: 8, label: "출력 전압 (V)" }}
            series={[
              { fn: (x) => regulate(x, r, load).vout, label: "출력 전압", color: trace.voltage },
              { fn: (x) => (load == null ? x : (x * load) / (r + load)), label: "제너 다이오드를 제거하면 출력은 얼마가 될까", color: trace.ref, dashed: true },
            ]}
            markers={[{ x: vin, y: vout, label: `${fixed(vout, 2)} V`, color: trace.voltage }]}
            lines={[{ y: VZ, label: "5.1 V" }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="입력 전압" value={vin} onChange={setVin} min={0} max={15} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="직렬 저항 R" value={r} onChange={setR} min={47} max={4700} log snap="E12" unit="Ω" />
        <SwitchField label="부하 연결" checked={loaded} onChange={setLoaded} hint="제너 다이오드 양단에 병렬 연결" />
        <SliderField label="부하 저항" value={rl} onChange={setRl} min={100} max={10000} log snap="E12" unit="Ω" disabled={!loaded} />
      </LabControls>
      <LabReadouts>
        <Readout label="출력 전압" value={`${fixed(vout, 2)} V`} color={trace.voltage} />
        <Readout label="제너 다이오드 전류" value={formatSI(iz, "A")} color={trace.current} />
        <Readout label="제너 다이오드 소비 전력" value={formatSI(pz, "W")} color={trace.power} sub="정격 0.5 W" />
        <Readout label="부하 전류" value={loaded ? formatSI(il, "A") : "부하 미연결"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
