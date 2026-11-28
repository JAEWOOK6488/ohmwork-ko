import * as React from "react"
import { Arrow, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Port, Readout, Schematic, SliderField, Tex, Wire, formatSI, trace } from "@/lab"

/** Current that reads as "fast" on the wires. The sliders stop at 10 mA. */
const SCALE = 0.005

/**
 * One node, three branches. Set the current coming in (I1) and the current one
 * branch takes away (I2); KCL fixes the third: I3 = I1 − I2. When I2 is the
 * larger, I3 turns negative: its real direction is into the node.
 */
export function KclNodeLab() {
  // sliders work in mA so the steps stay exact (0.5 mA), the model in amps
  const [in1, setIn1] = React.useState(5)
  const [out2, setOut2] = React.useState(3)
  const i1 = in1 / 1000
  const i2 = out2 / 1000
  const i3 = i1 - i2
  const reversed = i3 < 0
  const mA = (v: number) => formatSI(v / 1000, "A")

  let note: string
  if (i1 === 0 && i2 === 0) note = "세 지로 모두 전류가 흐르지 않습니다. 0 = 0 + 0이므로 법칙은 그대로 성립합니다."
  else if (i3 === 0) note = `유입된 ${formatSI(i1, "A")}가 모두 지로 2로 흘러나가고, 지로 3에는 전류가 없습니다.`
  else if (i2 === 0) note = `지로 2에는 전류가 없고, 유입된 ${formatSI(i1, "A")} 전부 지로 3으로 흘러나갑니다.`
  else if (reversed) {
    const lead = i1 === 0 ? `I1은 0인데 지로 2에서 흘러나가야 하는 전류는 ${formatSI(i2, "A")}입니다. 이 전류는` : ` 지로 2가 흘려보내야 할 ${formatSI(i2, "A")}, I1이 보내는 ${formatSI(i1, "A")}보다 많습니다. 차이인 ${formatSI(-i3, "A")} `
    note = `${lead}은 지로 3에서만 보충될 수 있습니다. I3는 음수로 계산되었으므로, 실제 방향은 도면에 가정한 방향과 반대이며 노드로 유입되는 쪽입니다.`
  } else note = `노드로 유입되는 전류 ${formatSI(i1, "A")}，유출되는 전류 ${formatSI(i2, "A")} + ${formatSI(i3, "A")}。들어온 만큼 나가므로 노드에 전하가 쌓이지 않습니다.`

  return (
    <Lab
      title="노드의 전류"
      hint="I1과 I2를 정하면, I3은 들어오는 양과 나가는 양이 같아지는 값으로 저절로 정해진다."
      onReset={() => {
        setIn1(5)
        setOut2(3)
      }}
    >
      <LabStage>
        {/*
          Node at (140, 75). I1 arrives from (30, 75); I2 leaves along the top to (270, 30); I3 along the bottom to (270, 120).
          Arrows with their values: I1 under its wire (y = 89), I2 and I3 inside the fork (y = 42 and y = 108).
        */}
        <Schematic width={300} height={150} label="한 노드에 가지 세 개가 연결되어 있다: 하나는 들어오고, 둘은 나간다">
          <Wire points={[[30, 75], [140, 75]]} current={i1} scale={SCALE} />
          <Wire points={[[140, 75], [140, 30], [270, 30]]} current={i2} scale={SCALE} />
          <Wire points={[[140, 75], [140, 120], [270, 120]]} current={i3} scale={SCALE} />
          <Junction x={140} y={75} />
          <Port x={30} y={75} />
          <Port x={270} y={30} />
          <Port x={270} y={120} />
          <Arrow from={[55, 89]} to={[115, 89]} label={`I1 = ${formatSI(i1, "A")}`} color={trace.current} />
          <Arrow from={[175, 42]} to={[235, 42]} label={`I2 = ${formatSI(i2, "A")}`} color={trace.current} />
          {reversed ? (
            <Arrow from={[235, 108]} to={[175, 108]} label={`들어옴 ${formatSI(-i3, "A")}`} color={trace.current} />
          ) : (
            <Arrow from={[175, 108]} to={[235, 108]} label={`I3 = ${formatSI(i3, "A")}`} color={trace.current} labelSide={-1} />
          )}
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="노드로 들어오는 I1" value={in1} onChange={setIn1} min={0} max={10} step={0.5} format={mA} color={trace.current} />
        <SliderField label="가지 2에서 나가는 I2" value={out2} onChange={setOut2} min={0} max={10} step={0.5} format={mA} color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="I1(유입)" value={formatSI(i1, "A")} color={trace.current} />
        <Readout label="I2(유출)" value={formatSI(i2, "A")} color={trace.current} />
        <Readout label={<Tex>{"I_3 = I_1 - I_2"}</Tex>} value={formatSI(i3, "A")} color={trace.current} sub={reversed ? "음수 부호: 실제로는 유입" : "유출"} />
      </LabReadouts>
      <LabNote tone={reversed ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
