import * as React from "react"
import { Capacitor, Ground, Inductor, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Port, Readout, Resistor, Schematic, SliderField, TAU, Tex, Wire, formatSI, percent, sig, tex, trace } from "@/lab"

/** About 5 cm of wire, and a pin plus a scope probe at the far end. */
const L = 50e-9
const C = 20e-12
/** The logic swing, and what a 3.3 V pin usually tolerates (supply + 0.3 V). */
const VDD = 3.3
const V_LIMIT = 3.6

const W0 = 1 / Math.sqrt(L * C)
const Z0 = Math.sqrt(L / C)
const F0 = W0 / TAU
/** Time axis in ns; the edge leaves the driver at EDGE_NS. */
const WINDOW_NS = 60
const EDGE_NS = 5
const DT_NS = 0.05

/** Voltage across C, t seconds after a 0 → 1 step into the series R-L-C. Closed form for every damping ratio. */
function stepResponse(t: number, zeta: number): number {
  if (t <= 0) return 0
  const a = zeta * W0
  if (Math.abs(zeta - 1) < 1e-3) return 1 - Math.exp(-a * t) * (1 + a * t)
  if (zeta < 1) {
    const wd = W0 * Math.sqrt(1 - zeta * zeta)
    return 1 - Math.exp(-a * t) * (Math.cos(wd * t) + (a / wd) * Math.sin(wd * t))
  }
  const s = W0 * Math.sqrt(zeta * zeta - 1)
  const s1 = -a + s
  const s2 = -a - s
  return 1 - (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s2 - s1)
}

/** A fast logic edge into stray L and C: overshoot and ringing, and the series resistor that tames them. */
export function RingingLab() {
  const [r, setR] = React.useState(22)

  const zeta = r / (2 * Z0)
  const q = Z0 / r
  const { points, rise } = React.useMemo(() => {
    const points: [number, number][] = []
    let t10 = Number.NaN
    let t90 = Number.NaN
    let prev = 0
    for (let k = 0; k * DT_NS <= WINDOW_NS + 1e-9; k++) {
      const ns = k * DT_NS
      const y = stepResponse((ns - EDGE_NS) * 1e-9, zeta)
      // first crossings of 10% and 90%, interpolated between samples
      if (Number.isNaN(t10) && y >= 0.1) t10 = ns - (DT_NS * (y - 0.1)) / (y - prev || 1)
      if (Number.isNaN(t90) && y >= 0.9) t90 = ns - (DT_NS * (y - 0.9)) / (y - prev || 1)
      prev = y
      points.push([ns, VDD * y])
    }
    return { points, rise: (t90 - t10) * 1e-9 }
  }, [zeta])

  const overshoot = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : 0
  const peak = VDD * (1 + overshoot)
  const ringing = zeta < 1
  const riseText = Number.isFinite(rise) ? formatSI(rise, "s") : `초과 ${WINDOW_NS} ns`
  const rText = formatSI(r, "Ω")

  let tone: "good" | "warn" | "bad"
  let note: React.ReactNode
  if (overshoot > 0.3) {
    tone = "bad"
    note = `R = ${rText}，Q = ${sig(q, 2)}: 전압이 한 번에 ${formatSI(peak, "V")} 까지 치솟은 뒤에야 되돌아와, 여러 주기 동안 진동을 반복합니다. 3.3 V 칩의 핀은 보통 ${V_LIMIT} V까지만 허용되며, 이를 넘는 부분은 핀의 보호 다이오드로 흘러듭니다.`
  } else if (peak > V_LIMIT) {
    tone = "warn"
    note = `R = ${rText}: 또 ${percent(overshoot, 1)} 의 오버슈트, 피크 ${formatSI(peak, "V")}, 여전히 ${V_LIMIT} V보다 높습니다. 저항을 조금 더 키우면 억제할 수 있습니다.`
  } else if (zeta <= 1.2) {
    tone = "good"
    note = (
      <>
        R = {rText}：{overshoot < 0.0005 ? "오버슈트 없음" : `오버슈트는 ${percent(overshoot, 1)}`}, 엣지가 깨끗하고 상승 시간은 {riseText}. 저항이{" "}
        <Tex>{String.raw`2\sqrt{L/C} = ${tex.si(2 * Z0, "Ω")}`}</Tex> 일 때, 진동이 막 멈춥니다.
      </>
    )
  } else {
    tone = "warn"
    note = `R = ${rText}: 링잉은 사라졌지만 엣지가 ${riseText}까지 느려집니다. 저항이 더 커지면 고속 신호의 레벨이 아직 안정되지 않은 상태에서 다음 비트 데이터가 도착합니다.`
  }

  /*
   * Schematic, 290 × 170. Signal path along y=60.
   *   driver port (30, 60), name above it
   *   R centre (90, 60) → terminals (60, 60) and (120, 60); labels above
   *   L centre (170, 60) → terminals (140, 60) and (200, 60); labels above
   *   node (230, 60); receiver port (260, 60), name above it
   *   C centre (230, 110) rot 90 → terminals (230, 80) and (230, 140); labels to its left (x ≤ 210), under the inductor
   *   ground hangs from (230, 140) down to y=158
   */
  return (
    <Lab title="엣지의 링잉" hint="구동단이 0 → 3.3 V의 이상적인 전이를 출력합니다. 루프의 저항을 조절하여 수신단 파형이 격렬한 진동에서 깨끗한 파형으로, 다시 느린 파형으로 변하는 모습을 확인하세요." onReset={() => setR(22)}>
      <LabStage>
        <Schematic width={290} height={170} label="구동단이 직렬 저항과 배선 인덕턴스를 거쳐, 대지 커패시턴스를 가진 수신단에 연결됩니다">
          <Wire
            points={[
              [30, 60],
              [60, 60],
            ]}
          />
          <Wire
            points={[
              [120, 60],
              [140, 60],
            ]}
          />
          <Wire
            points={[
              [200, 60],
              [260, 60],
            ]}
          />
          <Wire
            points={[
              [230, 60],
              [230, 80],
            ]}
          />
          <Resistor x={90} y={60} label="루프 저항" value={rText} />
          <Inductor x={170} y={60} label="배선 인덕턴스" value={formatSI(L, "H")} />
          <Capacitor x={230} y={110} rot={90} label="부하 커패시턴스" value={formatSI(C, "F")} labelSide="left" />
          <Junction x={230} y={60} />
          <Ground x={230} y={140} />
          <Port x={30} y={60} label="구동단" side="top" />
          <Port x={260} y={60} label="수신단" side="top" color={trace.voltage} />
        </Schematic>
        <Plot
          className="mt-4"
          height={250}
          x={{ min: 0, max: WINDOW_NS, label: "시간 (ns)" }}
          y={{ min: -0.5, max: 7, label: "전압 (V)", ticks: [0, 2, 4, 6] }}
          series={[
            {
              points: [
                [0, 0],
                [EDGE_NS, 0],
                [EDGE_NS, VDD],
                [WINDOW_NS, VDD],
              ],
              label: "구동단(이상적인 전이)",
              color: trace.ref,
              dashed: true,
            },
            { points, label: "수신단에서 실제로 보이는 파형", color: trace.voltage },
          ]}
          lines={[{ y: V_LIMIT, label: `핀 최대치 ${V_LIMIT} V`, color: trace.power }]}
        />
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="루프 저항 R(구동 핀 내부 저항 + 외부 직렬 저항)" value={r} onChange={setR} min={4.7} max={330} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="피크 전압" value={formatSI(peak, "V")} sub={`오버슈트 ${percent(overshoot, 1)}`} color={trace.voltage} />
        <Readout label="Q 값" value={sig(q, 2)} sub={<Tex>{String.raw`\sqrt{L/C}/R`}</Tex>} />
        <Readout label="링잉 주파수" value={ringing ? formatSI(F0 * Math.sqrt(1 - zeta * zeta), "Hz") : "진동 없음"} sub={ringing ? `LC 공진 주파수 ${formatSI(F0, "Hz")}` : "감쇠가 충분히 큼"} />
        <Readout label="상승 시간" value={riseText} sub="10%에서 90%까지" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
