import * as React from "react"
import { catVar } from "@/lib/categorical"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, Segmented, SliderField, Wire, clamp, fixed, formatSI, sig, trace } from "@/lab"

/*
 * IPC-2221 trace sizing:
 *   I = k · ΔT^0.44 · A^0.725      A in mil², k = 0.048 (outer layer) or 0.024 (inner layer)
 *   A = (I / (k · ΔT^0.44))^(1 / 0.725),   width = A / thickness,   1 oz copper = 1.378 mil ≈ 35 μm
 * Resistance of the trace: R = ρ · L / (w · t), ρ(copper) = 1.72e-8 Ω·m.
 */
const MIL_PER_OZ = 1.378
const M_PER_OZ = 35e-6
const MM_PER_MIL = 0.0254
const RHO_CU = 1.72e-8
/** Narrowest trace a low-cost fab will make, in mm (order of magnitude). The resistance uses at least this width. */
const FAB_MIN = 0.15
/** The IPC-2221 charts stop around 400 mil. */
const CHART_MAX = 10

const COPPER = catVar("amber")
const PX_PER_MM = 12
const MAX_PX = 64

type Oz = "0.5" | "1" | "2"
type Layer = "outer" | "inner"

function widthMm(i: number, dT: number, oz: number, layer: Layer) {
  const k = layer === "inner" ? 0.024 : 0.048
  const area = (i / (k * dT ** 0.44)) ** (1 / 0.725)
  return (area / (oz * MIL_PER_OZ)) * MM_PER_MIL
}

const fmtMm = (w: number) => (w >= 10 ? sig(w, 3) : w >= 0.1 ? fixed(w, 2) : sig(w, 2))

/** How wide a trace must be for a given current, and what it costs in resistance and voltage drop. */
export function TraceWidthLab() {
  const [i, setI] = React.useState(1)
  const [dT, setDT] = React.useState(10)
  const [oz, setOz] = React.useState<Oz>("1")
  const [layer, setLayer] = React.useState<Layer>("outer")
  const [len, setLen] = React.useState(50)

  const ounces = Number(oz)
  const need = widthMm(i, dT, ounces, layer)
  const needMil = need / MM_PER_MIL
  const used = Math.max(need, FAB_MIN)
  const r = (RHO_CU * (len / 1000)) / ((used / 1000) * (ounces * M_PER_OZ))
  const drop = i * r
  const heat = i * i * r

  /*
   * Picture (300 × 150), top view at 12 px per mm:
   *   board 10..290 × 10..140; trace centred on y = 66 from pad (46, 66) to pad (254, 66),
   *   at most 64 px wide (y 34..98); width label above it; below, a 0603 part
   *   (1.6 × 0.8 mm = 19.2 × 9.6 px at 40..59.2 × 112..121.6) and a 5 mm scale bar (220..280, y = 117).
   */
  const px = clamp(used * PX_PER_MM, 1.5, MAX_PX)
  const tooWide = used * PX_PER_MM > MAX_PX

  const layerName = layer === "inner" ? "내층" : "외층"
  let tone: "neutral" | "warn" | "bad" = "neutral"
  let note: string
  if (need > CHART_MAX) {
    tone = "bad"
    note = `계산해 보면 필요 폭은 ${fmtMm(need)} mm이며, IPC-2221 도표가 다루는 범위(약 10 mm 이내)를 넘어섭니다. 이 값은 참고용으로만 보세요. 이렇게 큰 전류는 배선 하나에 맡기지 마세요. 넓은 구리 면, 두꺼운 구리박, 또는 외층을 쓰세요.`
  } else if (need > 3) {
    tone = "warn"
    note = `필요 폭은 ${fmtMm(need)} mm입니다. 이 정도로 넓은 선은 보통 구리 면 하나로 그립니다. 구리박을 두껍게 하거나, 외층으로 옮기거나, 허용 온도 상승을 넓히면 폭을 줄일 수 있습니다.`
  } else if (drop > 0.1) {
    tone = "warn"
    note = `온도 상승은 문제없지만 이 ${len} mm 길이 선에서 ${formatSI(drop, "V")}만큼 전압이 떨어집니다. 전원선은 온도 상승만 보면 안 되고 전압 강하도 함께 봐야 합니다. 폭을 넓히거나 선을 짧게 줄이세요.`
  } else if (need < FAB_MIN) {
    note = `온도 상승 기준으로 계산하면 ${fmtMm(need)} mm이면 되며, 공장에서 만들 수 있는 가장 얇은 선(약 0.1–0.15 mm)보다도 얇습니다. 이런 작은 전류의 선은 평소 쓰는 0.2–0.25 mm로 그리면 됩니다. 아래 저항은 ${FAB_MIN} mm로 계산한 값입니다.`
  } else {
    note = `${formatSI(i, "A")} 전류, 허용 온도 상승 ${dT}°C，${layerName}배선은 최소 ${fmtMm(need)} mm（${sig(needMil, 3)} mil 폭이어야 합니다.${layer === "inner" ? "내층은 기판 소재에 둘러싸여 방열이 나빠서, 같은 전류에도 외층보다 훨씬 넓어야 합니다." : "실제로 그릴 때는 여유를 조금 더 두세요."}`
  }

  return (
    <Lab
      title="배선 폭 계산기"
      hint="전류, 구리 두께, 허용 온도 상승을 조절해 배선을 얼마나 넓게 그려야 할지 확인하세요. 배선을 길게 늘려서 저항과 전압 강하도 확인할 수 있습니다."
      onReset={() => {
        setI(1)
        setDT(10)
        setOz("1")
        setLayer("outer")
        setLen(50)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={300} height={150} label={`폭 ${fmtMm(used)} mm 배선 옆에 같은 비율로 0603 저항을 그렸습니다.`}>
            <rect x={10} y={10} width={280} height={130} rx={6} fill={catVar("green", true)} stroke="var(--border)" />
            <path d="M46 66H254" stroke={COPPER} strokeWidth={px} strokeLinecap="butt" />
            <circle cx={46} cy={66} r={8} fill={COPPER} stroke="none" />
            <circle cx={254} cy={66} r={8} fill={COPPER} stroke="none" />
            <circle cx={46} cy={66} r={3} fill="var(--background)" stroke="none" />
            <circle cx={254} cy={66} r={3} fill="var(--background)" stroke="none" />
            <Wire points={[[46, 66], [254, 66]]} current={i} scale={10} color="none" />
            <Label x={150} y={66 - px / 2 - 8}>
              선폭 {fmtMm(used)} mm{tooWide ? "(그림에 다 안 들어감)" : ""}
            </Label>
            {/* a 0603 part at the same scale */}
            <rect x={40} y={112} width={19.2} height={9.6} fill="var(--background)" strokeWidth={1} />
            <rect x={40} y={112} width={4.5} height={9.6} fill="var(--muted-foreground)" stroke="none" />
            <rect x={54.7} y={112} width={4.5} height={9.6} fill="var(--muted-foreground)" stroke="none" />
            <Label x={66} y={121} anchor="start" muted>
              0603 저항, 같은 비율
            </Label>
            {/* 5 mm scale bar */}
            <path d="M220 117H280M220 113V121M280 113V121" stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <Label x={250} y={134} muted>
              5 mm
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: 10, label: "전류 (A)" }}
            y={{ min: 0, max: CHART_MAX, label: "필요 선폭 (mm)" }}
            series={[
              { fn: (a) => widthMm(a, dT, ounces, "outer"), label: "외층", color: trace.current },
              { fn: (a) => widthMm(a, dT, ounces, "inner"), label: "내층", color: trace.second, dashed: true },
            ]}
            markers={[{ x: i, y: Math.min(need, CHART_MAX), label: `${fmtMm(need)} mm`, color: layer === "inner" ? trace.second : trace.current }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="전류" value={i} onChange={setI} min={0.1} max={10} step={0.1} unit="A" color={trace.current} />
        <SliderField label="허용 온도 상승" value={dT} onChange={setDT} min={10} max={60} step={5} unit="°C" />
        <SliderField label="배선 길이" value={len} onChange={setLen} min={5} max={200} step={5} format={(v) => `${v} mm`} />
        <ControlField label="구리 두께">
          <Segmented aria-label="구리 두께" value={oz} onValueChange={setOz} options={[{ value: "0.5", label: "0.5 oz" }, { value: "1", label: "1 oz" }, { value: "2", label: "2 oz" }]} />
        </ControlField>
        <ControlField label="배선이 있는 층">
          <Segmented aria-label="배선이 있는 층" value={layer} onValueChange={setLayer} options={[{ value: "outer", label: "외층" }, { value: "inner", label: "내층" }]} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="필요 최소 선폭" value={`${fmtMm(need)} mm`} sub={`${sig(needMil, 3)} mil`} />
        <Readout label="배선 저항" value={formatSI(r, "Ω")} sub={`기준: 폭 ${fmtMm(used)} mm, 길이 ${len} mm`} />
        <Readout label="전압 강하" value={formatSI(drop, "V")} color={trace.voltage} sub={`발열 ${formatSI(heat, "W")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
