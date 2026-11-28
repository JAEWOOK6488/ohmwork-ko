import * as React from "react"
import { ControlField, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Mosfet, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, Wire, clamp, fixed, formatSI, sig, trace } from "@/lab"

type Kind = "logic" | "standard"

/*
 * Simplified MOSFET: the textbook square-law channel (transconductance K,
 * threshold Vth) in series with a fixed resistance for the silicon and the
 * package. Fully on, Rds = rs + 1 / (K·(Vgs − Vth)):
 *   logic-level  33 mΩ at 3.3 V, 26 mΩ at 4.5 V, 19 mΩ at 10 V  (AO3400 / IRLZ44N territory)
 *   standard     off at 3 V,      37 mΩ at 4.5 V, 20 mΩ at 10 V  (IRFZ44N territory)
 * Close to real parts, but not any one part's datasheet.
 */
const FETS: Record<Kind, { name: string; vth: number; k: number; rs: number }> = {
  logic: { name: "로직 레벨 MOSFET", vth: 1.5, k: 30, rs: 0.015 },
  standard: { name: "표준형", vth: 3, k: 30, rs: 0.015 },
}

const VDD = 12

type State = "off" | "half" | "on"

/** N-MOS low-side switch with a resistive load to VDD. "half" = the channel is pinched off and limits the current itself. */
function operate(vgs: number, fet: { vth: number; k: number; rs: number }, rl: number): { id: number; vds: number; state: State } {
  const vov = vgs - fet.vth
  if (vov <= 0) return { id: 0, vds: VDD, state: "off" }
  const rTot = rl + fet.rs
  const idSat = (fet.k / 2) * vov * vov
  // saturation: even carrying idSat, the channel still has more than Vov across it
  if (VDD - idSat * rTot >= vov) return { id: idSat, vds: VDD - idSat * rl, state: "half" }
  // triode: find the channel voltage where channel current equals what the load passes (monotonic, so bisect)
  let lo = 0
  let hi = Math.min(vov, VDD)
  for (let n = 0; n < 50; n++) {
    const mid = (lo + hi) / 2
    if (fet.k * (vov * mid - (mid * mid) / 2) < (VDD - mid) / rTot) lo = mid
    else hi = mid
  }
  const id = (VDD - (lo + hi) / 2) / rTot
  return { id, vds: VDD - id * rl, state: "on" }
}

/** A gate voltage, two kinds of N-MOSFET and a 12 V load: how "on" is the switch, and where does the heat go. */
export function MosfetSwitchLab() {
  const [vgs, setVgs] = React.useState(3.3)
  const [iLoad, setILoad] = React.useState(2)
  const [kind, setKind] = React.useState<Kind>("logic")
  const fet = FETS[kind]
  const other = FETS[kind === "logic" ? "standard" : "logic"]
  const rl = VDD / iLoad

  const { id, vds, state } = operate(vgs, fet, rl)
  const rds = id > 0 ? vds / id : Infinity
  const p = vds * id
  const brightness = (id / iLoad) ** 2
  /** Effective drain–source resistance, for the plot. Infinity while off. */
  const rdsAt = (v: number, f: typeof fet) => {
    const o = operate(v, f, rl)
    return o.id > 0 ? o.vds / o.id : Infinity
  }

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (state === "off") {
    note = `차단: Vgs가 문턱 전압(${fixed(fet.vth, 1)} V)을 넘지 못해 채널이 형성되지 않고, D–S 사이가 끊겨 부하에 전류가 흐르지 않습니다.`
  } else if (state === "half") {
    tone = p >= 1 ? "bad" : "warn"
    note = `반만 열림: 트랜지스터가 통과시킬 수 있는 전류는 ${formatSI(id, "A")}, 부하가 필요로 하는 전류는 ${formatSI(iLoad, "A")}. 12 V 중 ${fixed(vds, 1)} V가 소자에 걸려 발열 ${formatSI(p, "W")}${p >= 1 ? ", 칩 형태의 작은 소자는 몇 초 만에 타 버립니다" : ""}。${kind === "standard" && vgs <= 3.5 ? "마이크로컨트롤러의 3.3 V 핀으로는 일반 소자를 구동할 수 없어 로직 레벨 소자로 바꿔야 합니다." : "게이트 전압을 더 높여야 합니다."}`
  } else if (p >= 1) {
    tone = "warn"
    note = `도통은 됐지만 Rds(on)이 아직 ${formatSI(rds, "Ω")}，${formatSI(id, "A")} 전류가 흐르면 발열이 ${formatSI(p, "W")}, 방열판이 필요합니다. 게이트 전압을 더 높이거나 Rds(on)이 더 작은 소자로 바꾸세요.`
  } else {
    tone = "good"
    note = `완전 도통: Rds(on)은 단 ${formatSI(rds, "Ω")}, 부하 ${formatSI(rl, "Ω")} 보다 훨씬 작습니다. 소자 양단 전압 강하는 단 ${formatSI(vds, "V")}, 발열은 ${formatSI(p, "W")}, 게이트는 지속적인 전류가 필요하지 않습니다.`
  }

  return (
    <Lab
      title="MOSFET 스위치 실험대"
      hint="먼저 게이트 전압을 3.3 V로 고정하고 두 소자를 전환해 비교하세요. 그다음 0에서 천천히 올리며 D–S 사이 저항이 무한대에서 밀리옴 수준으로 떨어지는 모습을 보세요."
      onReset={() => {
        setVgs(3.3)
        setILoad(2)
        setKind("logic")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (50,130) → gate (110,130). N-MOS (140,130): drain (154,100), source (154,160).
           * Lamp (154,70) vertical: terminals (154,40) / (154,100). Rail at (154,30), ground at (154,172).
           */}
          <Schematic width={260} height={196} label="N 채널 MOSFET을 12 V 부하와 접지 사이에 연결해 로우사이드 스위치로 사용">
            <Wire points={[[50, 130], [110, 130]]} />
            <Wire points={[[154, 30], [154, 40]]} current={id} scale={2} />
            <Wire points={[[154, 160], [154, 172]]} current={id} scale={2} />
            <Rail x={154} y={30} label="12 V" />
            <Lamp x={154} y={70} rot={90} brightness={brightness} label="부하" />
            <Mosfet x={140} y={130} label="N-MOS" value={`Vds ${vds >= 1 ? `${fixed(vds, 1)} V` : formatSI(vds, "V")}`} color={p >= 1 ? trace.power : undefined} />
            <Ground x={154} y={172} />
            <Port x={50} y={130} label={`${fixed(vgs, 1)} V`} side="bottom" color={trace.voltage} />
            <Label x={50} y={117} muted>
              게이트
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="드레인과 소스 사이 등가 저항의 게이트 전압 의존 곡선"
              x={{ min: 0, max: 10, label: "게이트-소스 전압 Vgs (V)" }}
              y={{ min: 0.01, max: 1000, log: true, format: (v) => (!Number.isFinite(v) ? "∞" : v >= 1000 ? `${sig(v / 1000, 3)}k` : sig(v, 3)), label: "D–S 사이 저항 (Ω)" }}
              series={[
                { fn: (v) => rdsAt(v, fet), label: `${fet.name}（Vth ${fixed(fet.vth, 1)} V）`, color: trace.second },
                { fn: (v) => rdsAt(v, other), label: `${other.name}, 비교`, color: trace.ref, dashed: true },
              ]}
              markers={[{ x: vgs, y: clamp(rds, 0.01, 1000), label: state === "off" ? "차단" : formatSI(rds, "Ω"), color: trace.second }]}
              lines={[{ y: rl, label: `부하 ${formatSI(rl, "Ω")}` }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">세로축은 로그 눈금이며 한 칸이 10배입니다. 곡선이 부하선과 만나는 지점에서 소자의 발열이 가장 큽니다.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="게이트 전압 Vgs" value={vgs} onChange={setVgs} min={0} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="완전 도통 시 부하 전류" value={iLoad} onChange={setILoad} min={0.5} max={5} step={0.1} format={(v) => `${fixed(v, 1)} A`} color={trace.current} />
        <ControlField label="MOSFET 유형">
          <Segmented
            aria-label="MOSFET 유형"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "logic", label: "로직 레벨 MOSFET" },
              { value: "standard", label: "표준형" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="상태" value={state === "off" ? "차단" : state === "half" ? "반쯤 켜짐" : "도통"} />
        <Readout label="D–S 사이의 저항" value={formatSI(rds, "Ω")} color={trace.second} sub={state === "on" ? "바로 Rds(on)" : state === "half" ? "Rds(on)보다 훨씬 큼" : undefined} />
        <Readout label="드레인 전류 Id" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="소자 소비 전력" value={formatSI(p, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
