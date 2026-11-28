import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Battery, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, Switch, SwitchField, Wire, formatSI, lerp, trace } from "@/lab"

const WATER = catVar("teal")

/** The water analogy next to the real thing: pump ↔ battery, narrow pipe ↔ resistor, valve ↔ switch. */
export function WaterCircuitLab() {
  const [v, setV] = React.useState(6)
  const [r, setR] = React.useState(300)
  const [on, setOn] = React.useState(true)
  const i = on ? v / r : 0
  // the narrow pipe gets thinner as resistance grows (log scale, like the slider)
  const bore = lerp(13, 2.5, Math.log(r / 100) / Math.log(20))
  return (
    <Lab
      title="수로와 회로"
      hint="왼쪽은 물, 오른쪽은 전기입니다. 전압과 저항을 조절한 뒤 회로를 끊어 보세요."
      onReset={() => {
        setV(6)
        setR(300)
        setOn(true)
      }}
    >
      <LabStage>
        <div className="flex flex-wrap justify-center gap-x-10 gap-y-4">
          <figure>
            <Schematic width={250} height={180} label="펌프가 물을 밀어 가느다란 관을 지나게 하는 닫힌 수로">
              <path d="M40 30H210V150H40Z" stroke="var(--input)" strokeWidth={16} />
              {/* the narrow section, with funnels at both ends */}
              <path d="M210 58V122" stroke="var(--sunken)" strokeWidth={18} strokeLinecap="butt" />
              <path d={`M202 58H218L${210 + bore / 2} 72V108L218 122H202L${210 - bore / 2} 108V72Z`} fill="var(--input)" stroke="none" />
              <Wire points={[[40, 150], [40, 30], [210, 30], [210, 150], [40, 150]]} current={i} scale={0.06} color="none" dotColor={WATER} />
              {/* valve */}
              <path d="M116 22L134 38V22L116 38Z" fill={on ? "var(--background)" : "currentColor"} />
              <Label x={125} y={14} muted>
                밸브{on ? "（열림）" : "（닫힘）"}
              </Label>
              {/* pump */}
              <circle cx={40} cy={90} r={17} fill="var(--background)" />
              <path d="M33 96L40 82L47 96Z" fill={WATER} stroke="none" />
              <Label x={64} y={86} anchor="start">
                펌프
              </Label>
              <Label x={64} y={102} anchor="start" muted>
                수압을 공급
              </Label>
              <Label x={194} y={86} anchor="end">
                가느다란 관
              </Label>
              <Label x={194} y={102} anchor="end" muted>
                물의 흐름을 방해
              </Label>
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">수로: 펌프 → 가느다란 관 → 펌프로 복귀</figcaption>
          </figure>
          <figure>
            <Schematic width={250} height={180} label="배터리, 스위치, 저항으로 이루어진 닫힌 회로">
              <Wire points={[[40, 60], [40, 30], [95, 30]]} current={i} scale={0.06} />
              <Wire points={[[155, 30], [210, 30], [210, 60]]} current={i} scale={0.06} />
              <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.06} />
              <Switch x={125} y={30} closed={on} onClick={() => setOn((o) => !o)} label="스위치" labelSide="bottom" />
              <Battery x={40} y={90} rot={90} label="배터리" value="전압을 공급" />
              <Resistor x={210} y={90} rot={90} label="저항" value="전류를 방해" labelSide="left" />
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">회로: 배터리 → 저항 → 배터리로 복귀</figcaption>
          </figure>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="전압(수압)" value={v} onChange={setV} min={1} max={12} step={0.5} unit="V" color={trace.voltage} />
        <SliderField label="저항(관이 가늘수록 커짐)" value={r} onChange={setR} min={100} max={2000} log unit="Ω" />
        <SwitchField label="회로 연결" checked={on} onChange={setOn} />
      </LabControls>
      <LabReadouts>
        <Readout label="전압" value={formatSI(v, "V")} color={trace.voltage} />
        <Readout label="저항" value={formatSI(r, "Ω")} />
        <Readout label="전류" value={formatSI(i, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote tone={on ? "neutral" : "warn"}>
        {on
          ? `${formatSI(v, "V")}의 전압이 전하를 밀어 ${formatSI(r, "Ω")}의 저항을 지나게 하여 ${formatSI(i, "A")}의 전류를 만든다.`
          : "회로가 끊어졌습니다: 배터리 전압은 그대로지만 전하가 갈 길이 없어 전류는 0입니다."}
      </LabNote>
    </Lab>
  )
}
