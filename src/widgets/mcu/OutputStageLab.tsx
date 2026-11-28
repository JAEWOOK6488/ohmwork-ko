import * as React from "react"
import {
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Mosfet,
  Port,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SwitchField,
  Wire,
  formatSI,
  trace,
} from "@/lab"

const VDD = 3.3
const R_PULL = 4700

/**
 * The two transistors behind an output pin. Push-pull drives both ways;
 * open-drain can only pull low, so a "1" needs an external pull-up — without
 * one the pin is left floating.
 */
export function OutputStageLab() {
  const [kind, setKind] = React.useState<"pp" | "od">("pp")
  const [out, setOut] = React.useState<"1" | "0">("1")
  const [pullup, setPullup] = React.useState(false)

  const pOn = kind === "pp" && out === "1"
  const nOn = out === "0"
  const pin: "high" | "low" | "float" = nOn ? "low" : pOn || pullup ? "high" : "float"
  // the only current in this picture: pull-up → pin → lower transistor → ground
  const i = nOn && pullup ? VDD / R_PULL : 0
  const pinText = pin === "high" ? "3.3 V" : pin === "low" ? "0 V" : "플로팅"
  const upper = kind === "od" ? "사용 안 함" : pOn ? "도통" : "차단"
  const lower = nOn ? "도통" : "차단"

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (kind === "pp") {
    note =
      out === "1"
        ? `푸시풀 출력 1: 상단 트랜지스터가 도통하여 핀을 3.3 V에 연결하며, 외부로 전류를 공급할 수 있습니다(소스 전류).${pullup ? "이때 외부 풀업은 동작하지 않습니다." : ""}`
        : `푸시풀 출력 0: 하단 트랜지스터가 도통하여 핀을 접지에 연결하며, 들어오는 전류를 흡수할 수 있습니다(싱크 전류).${pullup ? `풀업 저항에 헛되이 흐르는 전류 ${formatSI(i, "A")}。` : ""}`
  } else if (out === "0") {
    note = `오픈 드레인 출력 0: 하단 트랜지스터가 도통하여 핀이 접지로 끌려갑니다.${pullup ? `풀업 저항에 흐르는 전류 ${formatSI(i, "A")}。` : ""}`
  } else if (pullup) {
    tone = "good"
    note = "오픈 드레인 출력 1: 하단 트랜지스터가 차단되어 칩이 「놓고」, 외부 풀업 저항이 핀을 3.3 V로 끌어올립니다."
  } else {
    tone = "warn"
    note = "오픈 드레인 출력 1이지만 풀업이 없음: 도통하는 트랜지스터가 없어 핀이 고임피던스 상태가 되며, 레벨을 결정하는 것이 없습니다. 오픈 드레인 출력에는 반드시 풀업 저항을 연결해야 합니다."
  }

  /*
   * Layout (300 × 200). Chip boundary: dashed box x 16–150, y 6–194.
   *   control box x 24–44, y 66–146 → gates at (56, 76) and (56, 136)
   *   P-MOSFET (86, 76) flipped: source (100, 46) on the rail, drain (100, 106)
   *   N-MOSFET (86, 136): drain (100, 106), source (100, 166) on ground
   *   output node (100, 106) → pad (150, 106) → (200, 106) → port (250, 106)
   *   external pull-up (200, 76) vertical: A (200, 46) on its rail, B (200, 106)
   */
  return (
    <Lab
      title="푸시풀 출력과 오픈 드레인 출력"
      hint="출력 유형을 전환하고 프로그램이 1 또는 0을 쓰게 하여, 어느 트랜지스터가 도통하는지, 핀이 어떤 레벨인지 확인하세요."
      onReset={() => {
        setKind("pp")
        setOut("1")
        setPullup(false)
      }}
    >
      <LabStage>
        <Schematic width={300} height={200} label="출력 핀 내부의 상단·하단 트랜지스터, 그리고 외부 풀업 저항">
          <rect x={16} y={6} width={134} height={188} rx={6} stroke="var(--input)" strokeDasharray="4 4" />
          <Label x={24} y={21} anchor="start" muted>
            칩 내부
          </Label>
          <rect x={24} y={66} width={20} height={80} rx={3} />
          <Label x={34} y={162} muted>
            제어
          </Label>
          <Wire points={[[44, 76], [56, 76]]} />
          <Wire points={[[44, 136], [56, 136]]} />
          <Rail x={100} y={46} label="3.3 V" />
          <Mosfet type="p" flip x={86} y={76} dim={!pOn} />
          <Mosfet type="n" x={86} y={136} dim={!nOn} />
          {/* names beside the transistors (kept out of the parts so they do not fade with them) */}
          <Label x={114} y={73} anchor="start">
            상단
          </Label>
          <Label x={114} y={88} anchor="start" muted>
            {upper}
          </Label>
          <Label x={114} y={133} anchor="start">
            하단
          </Label>
          <Label x={114} y={148} anchor="start" muted>
            {lower}
          </Label>
          <Ground x={100} y={166} />
          <Wire points={[[100, 106], [250, 106]]} />
          <Junction x={100} y={106} />
          <rect x={146} y={102} width={8} height={8} fill="var(--background)" />
          {pullup && (
            <>
              <Rail x={200} y={46} label="3.3 V" />
              <Resistor x={200} y={76} rot={90} label="외부 풀업" value={formatSI(R_PULL, "Ω")} />
              <Junction x={200} y={106} />
              <Wire points={[[200, 46], [200, 106], [100, 106], [100, 166]]} current={i} scale={0.0007} color="none" />
            </>
          )}
          <Port x={250} y={106} label="핀" />
          <Label x={200} y={130} color={pin === "float" ? undefined : trace.voltage} muted={pin === "float"}>
            {pinText}
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="출력 유형">
          <Segmented
            aria-label="출력 유형"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "pp", label: "푸시풀" },
              { value: "od", label: "오픈 드레인" },
            ]}
          />
        </ControlField>
        <ControlField label="프로그램이 핀에 쓰기">
          <Segmented
            aria-label="프로그램이 핀에 쓰기"
            value={out}
            onValueChange={setOut}
            options={[
              { value: "1", label: "1" },
              { value: "0", label: "0" },
            ]}
          />
        </ControlField>
        <SwitchField label="외부 풀업 저항" checked={pullup} onChange={setPullup} />
      </LabControls>
      <LabReadouts>
        <Readout label="상단" value={upper} />
        <Readout label="하단 스위치" value={lower} />
        <Readout label="핀" value={pin === "high" ? "3.3 V (높음)" : pin === "low" ? "0 V (낮음)" : "고임피던스 (플로팅)"} color={trace.voltage} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
