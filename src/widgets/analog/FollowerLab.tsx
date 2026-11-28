import * as React from "react"
import { Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Rail, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, formatSI, parallel, percent, trace } from "@/lab"

const VS = 5
const R1 = 10e3
const R2 = 10e3
const V_OPEN = (VS * R2) / (R1 + R2) // 2.5 V with nothing connected
const I_MAX = 0.02 // what this op-amp's output can deliver

/** The divider feeding the load directly: the load sits in parallel with R2. */
const direct = (rl: number) => {
  const lower = parallel(R2, rl)
  return (VS * lower) / (R1 + lower)
}
/** Through a follower: the output copies the tap, until the output current limit. */
const buffered = (rl: number) => Math.min(V_OPEN, I_MAX * rl)

/** A loaded voltage divider, with and without a voltage follower in between. */
export function FollowerLab() {
  const [rl, setRl] = React.useState(1000)
  const [buffer, setBuffer] = React.useState(false)

  const v = buffer ? buffered(rl) : direct(rl)
  const iLoad = v / rl
  const tap = buffer ? V_OPEN : v
  const limited = buffer && I_MAX * rl < V_OPEN
  const drop = 1 - v / V_OPEN
  const color = buffer ? trace.good : trace.voltage

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (buffer && limited) {
    tone = "warn"
    note = `${formatSI(rl, "Ω")} 부하가 2.5 V에서 요구하는 ${formatSI(V_OPEN / rl, "A")}, 이 연산 증폭기의 20 mA 출력 능력을 넘어서 전압이 ${formatSI(v, "V")}. 전압 팔로워도 모든 부하를 구동할 수 있는 것은 아닙니다.`
  } else if (buffer) {
    tone = "good"
    note = `연산 증폭기의 입력단은 전류를 끌어가지 않으므로 분압점은 2.5 V에 안정적으로 머뭅니다. 출력단도 이를 따라 2.5 V가 되며, 부하가 요구하는 ${formatSI(iLoad, "A")} 전류 전체는 연산 증폭기의 전원이 공급합니다.`
  } else if (drop > 0.05) {
    tone = "warn"
    note = `부하가 R2와 병렬로 연결되어, 아래쪽 분압 저항이 10 kΩ에서 ${formatSI(parallel(R2, rl), "Ω")}, 전압은 2.5 V에서 ${formatSI(v, "V")}(줄어든 ${percent(drop)}）。`
  } else {
    note = `부하가 분압 저항보다 훨씬 커서 오직 ${formatSI(iLoad, "A")}, 전압은 겨우 ${percent(drop, 1)}. 부하 저항이 작을수록 전압이 더 많이 떨어집니다.`
  }

  return (
    <Lab
      title="분압기에 부하 연결: 직접 연결 vs 전압 팔로워 추가"
      hint="먼저 부하 저항을 작게 줄여 가며 전압이 어떻게 떨어지는지 보고, 그다음 팔로워를 켜세요."
      onReset={() => {
        setRl(1000)
        setBuffer(false)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Divider on x = 60: rail (60, 30), R1 (60, 60), tap (60, 95), R2 (60, 130), ground (60, 160).
           * Load RL (232, 140): top (232, 110), bottom (232, 170).
           * Follower: op-amp (150, 109), + on top → + (110, 95), − (110, 123), output (194, 109);
           * its supply pin meets the sloped top edge at (150, 94).
           */}
          <Schematic width={300} height={196} label={buffer ? "분압기 → 전압 팔로워 → 부하 연결" : "분압기를 부하에 직접 연결"}>
            <Rail x={60} y={30} label="5 V" />
            <Resistor x={60} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />
            <Wire points={[[60, 90], [60, 100]]} />
            <Resistor x={60} y={130} rot={90} label="R2" value="10 kΩ" labelSide="left" />
            <Ground x={60} y={160} />
            <Junction x={60} y={95} />
            <Resistor x={232} y={140} rot={90} label="RL" value={formatSI(rl, "Ω")} />
            <Ground x={232} y={170} />
            {buffer ? (
              <>
                <Wire points={[[60, 95], [110, 95]]} current={0} scale={0.002} />
                <Wire points={[[150, 56], [150, 94]]} current={iLoad} scale={0.002} />
                <Rail x={150} y={56} label="5 V" />
                <Wire points={[[194, 109], [194, 152], [100, 152], [100, 123], [110, 123]]} />
                <Wire points={[[194, 109], [232, 109], [232, 110]]} current={iLoad} scale={0.002} />
                <OpAmp x={150} y={109} plusOnTop />
                <Junction x={194} y={109} />
                <Label x={88} y={87} color={trace.voltage}>
                  {formatSI(tap, "V")}
                </Label>
                <Label x={240} y={99} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[60, 95], [232, 95], [232, 110]]} current={iLoad} scale={0.002} />
                <Label x={146} y={86} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            )}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 10, max: 1e6, log: true, label: "부하 저항 (Ω)" }}
            y={{ min: 0, max: 3, label: "부하 전압 (V)" }}
            series={[
              { fn: direct, label: "부하에 직접 연결", color: trace.voltage, dashed: buffer },
              { fn: buffered, label: "팔로워 경유", color: trace.good, dashed: !buffer },
            ]}
            markers={[{ x: rl, y: v, color }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="부하 저항 RL" value={rl} onChange={setRl} min={10} max={1e6} log snap="E12" unit="Ω" />
        <SwitchField label="전압 팔로워 연결" checked={buffer} onChange={setBuffer} hint="분압점과 부하 사이에 연산 증폭기 한 단 추가" />
      </LabControls>
      <LabReadouts>
        <Readout label="무부하 시의 분압" value={formatSI(V_OPEN, "V")} />
        <Readout label="부하 전압" value={formatSI(v, "V")} color={color} />
        <Readout label="분압점에서 빼 가는 전류" value={buffer ? "≈ 0" : formatSI(iLoad, "A")} color={trace.current} sub={buffer ? "연산 증폭기 입력단은 전류를 취하지 않음" : "전부 부하로 흘러 들어감"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
