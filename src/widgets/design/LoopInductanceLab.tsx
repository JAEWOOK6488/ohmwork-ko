import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Tex, Wire, formatSI, percent, sig, trace } from "@/lab"

/*
 * A decoupling capacitor at distance d from a chip's supply pin.
 *   loop inductance  L ≈ 1 nH per mm of distance   (rule of thumb, a rough estimate)
 *   spike on the pin V = L · di/dt,  di = 100 mA switching in t_r
 */
const NH_PER_MM = 1
const DI = 0.1
const VDD = 3.3

/** Pads are drawn neutral so they never read as part of the coloured loop. */
const PAD = "var(--muted-foreground)"

/** Spike in volts for a distance in mm and an edge time in ns. */
const spike = (d: number, tr: number) => (NH_PER_MM * d * 1e-9 * DI) / (tr * 1e-9)

/** How far the decoupling capacitor sits from the pin decides how big the supply spike is. */
export function LoopInductanceLab() {
  const [d, setD] = React.useState(10)
  const [tr, setTr] = React.useState(5)

  const lNh = NH_PER_MM * d
  const v = spike(d, tr)
  const ratio = v / VDD
  const tone = ratio <= 0.05 ? "good" : ratio <= 0.1 ? "warn" : "bad"
  const loopColor = tone === "good" ? trace.good : tone === "warn" ? "var(--warning)" : "var(--destructive)"

  /*
   * Picture (340 × 168), top view:
   *   chip body 252..316 × 38..122; its VDD pin ends at (242, 62), its GND pin at (242, 98).
   *   capacitor: right edge xr = 242 − (6 + 5.4·d), centre cx = xr − 10   (d = 1 → cx 220.6, d = 30 → cx 64)
   *     pads cx±10 × 54..68 (VDD) and 92..106 (GND), body cx±8 × 68..92
   *   loop: (cx, 62) → (262, 62) → (262, 98) → (cx, 98) → back up through the capacitor
   *   supply comes in from the top at (cx, 16); ground via at (cx, 119)
   *   dimension line at y = 140 from xr to 242, text at y = 158
   */
  const xr = 242 - (6 + 5.4 * d)
  const cx = xr - 10
  const note =
    tone === "good"
      ? `커패시터와 전원 핀 사이 거리 ${d} mm, 루프 인덕턴스 약 ${sig(lNh, 3)} nH. 100 mA가 ${tr} ns 동안 급변하면서 ${formatSI(v, "V")}의 스파이크만 생기고, 3.3 V의 5%에도 못 미쳐 칩이 느끼지 못합니다.`
      : tone === "warn"
        ? `스파이크 ${formatSI(v, "V")}, 3.3 V의 5%를 넘습니다. 전류가 급변하는 몇 나노초 동안 전기는 이 커패시터에서만 올 수 있는데, 그 경로가 ${d} mm 배선의 인덕턴스에 가로막힙니다. 커패시터를 더 가까이 옮기세요.`
        : `스파이크 ${formatSI(v, "V")}, 3.3 V의 ${percent(ratio)}입니다. 전원 핀이 이렇게 흔들리면 논리 레벨이 흐트러지고, ADC 측정값이 튀며, 심하면 칩이 리셋됩니다.${v > VDD ? "공식으로 계산하면 이미 전원 전압을 넘었지만, 실제로는 전압이 진작 무너진 상태입니다." : ""}이 커패시터는 너무 멀리 떨어져 있어, 없는 것이나 마찬가지입니다.`

  return (
    <Lab
      title="디커플링 커패시터가 얼마나 떨어져 있나"
      hint="커패시터를 멀리 떼어 놓고, 전류 변화를 빠르게 바꿔서 전원 핀의 스파이크를 보세요. 루프 인덕턴스는 mm당 약 1 nH로 대략 추정합니다."
      onReset={() => {
        setD(10)
        setTr(5)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={340} height={168} minScale={0.8} label={`위에서 본 도면: 디커플링 커패시터가 칩 전원 핀에서 ${d} mm 떨어져 있으며, 커패시터, 전원 핀, 접지 핀이 하나의 전류 루프를 이룹니다`}>
            {/* the loop: tinted area, then the path the fast current takes */}
            <rect x={cx} y={62} width={262 - cx} height={36} fill={loopColor} opacity={0.14} stroke="none" />
            <Wire points={[[cx, 62], [262, 62], [262, 98], [cx, 98], [cx, 62]]} current={1} scale={1} color={loopColor} width={3} />
            {/* supply coming in, and the capacitor's ground via */}
            <path d={`M${cx} 16V54M${cx} 106V114`} />
            <circle cx={cx} cy={119} r={5} fill="var(--background)" />
            <circle cx={cx} cy={119} r={1.5} fill="currentColor" stroke="none" />
            <Label x={cx + 8} y={28} anchor="start" color={trace.voltage}>
              3.3 V
            </Label>
            <Label x={cx - 10} y={123.5} anchor="end" muted>
              접지 비아
            </Label>
            {/* capacitor: two pads and the body */}
            <rect x={cx - 10} y={54} width={20} height={14} fill={PAD} stroke="none" />
            <rect x={cx - 10} y={92} width={20} height={14} fill={PAD} stroke="none" />
            <rect x={cx - 8} y={68} width={16} height={24} fill="var(--background)" strokeWidth={1.25} />
            <Label x={cx} y={84.5} size={12}>
              C
            </Label>
            {/* chip */}
            <path d="M316 56H326M316 80H326M316 104H326" />
            <rect x={252} y={38} width={64} height={84} rx={3} fill="var(--background)" />
            <Label x={258} y={66.5} anchor="start" size={12} muted>
              VDD
            </Label>
            <Label x={258} y={102.5} anchor="start" size={12} muted>
              GND
            </Label>
            <Label x={294} y={86} weight={600}>
              칩
            </Label>
            {d >= 10 && (
              <Label x={(cx + 10 + 242) / 2} y={84.5} color={loopColor}>
                전류 루프
              </Label>
            )}
            {/* distance */}
            <path d={`M${xr} 140H242M${xr} 134V146M242 134V146`} stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <Label x={(xr + 242) / 2} y={160} muted>
              d = {d} mm
            </Label>
          </Schematic>
          <Plot
            height={210}
            x={{ min: 0, max: 30, label: "커패시터와 전원 핀 사이 거리 (mm)" }}
            y={{ min: 0, max: 1000, label: "전압 스파이크 (mV)" }}
            series={[{ fn: (x) => spike(x, tr) * 1000, label: `100 mA가 ${tr} ns 내 변화`, color: trace.voltage }]}
            lines={[
              { y: 165, label: "3.3 V의 5%" },
              { y: 330, label: "10%" },
            ]}
            markers={[{ x: d, y: Math.min(v * 1000, 1000), label: v > 1 ? `${formatSI(v, "V")}(그래프 범위 밖)` : formatSI(v, "V"), color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="커패시터와 전원 핀 사이 거리 d" value={d} onChange={setD} min={1} max={30} step={1} format={(x) => `${x} mm`} />
        <SliderField label="전류 변화에 걸리는 시간" value={tr} onChange={setTr} min={1} max={10} step={0.5} format={(x) => `${x} ns`} />
      </LabControls>
      <LabReadouts>
        <Readout label="루프 인덕턴스 (대략 추정)" value={`약 ${sig(lNh, 3)} nH`} />
        <Readout label="전류 변화율" value={`${sig((DI / tr) * 1000, 3)} A/μs`} sub={<Tex>{String.raw`100\,\mathrm{mA} / ${tr}\,\mathrm{ns}`}</Tex>} color={trace.current} />
        <Readout label="전원 핀의 스파이크" value={formatSI(v, "V")} sub={`3.3 V의 ${percent(ratio, ratio < 0.1 ? 1 : 0)}`} color={trace.voltage} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
