import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, clamp, formatSI, percent, sig, trace } from "@/lab"

/** Rated power of the resistor on the bench: the three sizes the lesson's table talks about. */
const RATINGS = [
  { value: "0.1", label: "1/10 W", watts: 0.1, name: "1/10 W (0603 칩)" },
  { value: "0.25", label: "1/4 W", watts: 0.25, name: "1/4 W (일반 삽입형)" },
  { value: "1", label: "1 W", watts: 1, name: "1 W" },
] as const
type RatingId = (typeof RATINGS)[number]["value"]

/**
 * Battery + resistor loop where the resistor heats up with P = V² / R, beside
 * the P–V parabola. Push the voltage up and the part goes past its rating.
 */
export function PowerLab() {
  const [v, setV] = React.useState(5)
  const [r, setR] = React.useState(100)
  const [ratingId, setRatingId] = React.useState<RatingId>("0.25")
  const rating = RATINGS.find((x) => x.value === ratingId) ?? RATINGS[1]

  const i = v / r
  const p = v * i
  const ratio = p / rating.watts // 1 = exactly at the rating
  // the body shifts from the normal ink to the "heat" colour as it nears its rating, then starts to glow
  const heat = clamp(ratio, 0, 1)
  const bodyColor = `color-mix(in oklab, ${trace.power} ${Math.round(heat * 100)}%, var(--foreground))`
  const glow = clamp(ratio, 0, 3)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (p === 0) {
    tone = "neutral"
    note = "전압이 0이면 전류가 흐르지 않으므로 저항은 발열하지 않는다."
  } else if (ratio <= 0.5) {
    note = `전력 ${formatSI(p, "W")}, 정격 ${rating.label} 의 ${percent(ratio)}. 절반 이내이므로 여유가 있어 장시간 사용해도 된다.`
  } else if (ratio <= 1) {
    tone = "warn"
    note = `전력 ${formatSI(p, "W")}, 이미 정격 ${rating.label} 의 ${percent(ratio)}에 도달. 초과는 아니지만 저항이 눈에 띄게 뜨거워진다. 설계할 때는 보통 정격값의 절반 이내로만 쓴다.`
  } else if (ratio <= 2) {
    tone = "bad"
    note = `전력 ${formatSI(p, "W")}, 정격 초과: 정격의 ${rating.label}（${percent(ratio)}). 저항이 과열되어 변색되고 저항값이 변하며, 시간이 지나면 타 버린다. 정격 전력이 더 큰 저항으로 바꾸거나 저항값을 키운다.`
  } else {
    tone = "bad"
    note = `전력 ${formatSI(p, "W")}, 정격 ${rating.label} 의 ${sig(ratio, 2)} 배. 이 저항은 곧 연기가 나며 타 버린다.`
  }

  return (
    <Lab
      title="저항 발열 실험대"
      hint="전압과 저항을 조절하며 저항에 걸리는 전력을 보세요. 전압을 올릴 때 전력이 얼마나 빨리 커지는지 주의해서 보세요."
      onReset={() => {
        setV(5)
        setR(100)
        setRatingId("0.25")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Same loop as the Ohm's law bench. Battery (40, 90): + at (40, 60), − at (40, 120).
            Resistor (210, 90): terminals (210, 60) and (210, 120). Heat lines sit right of it (x 226–240).
          */}
          <Schematic width={250} height={180} label="배터리에 저항을 연결하면, 전력이 높아질수록 저항이 붉게 달아오른다">
            <Label x={125} y={19} color={trace.current}>
              I = {formatSI(i, "A")}
            </Label>
            {glow > 0.25 && <circle cx={210} cy={90} r={12 + glow * 5} fill={trace.power} stroke="none" opacity={0.06 + glow * 0.09} />}
            <Wire points={[[40, 60], [40, 30], [210, 30], [210, 60]]} current={i} scale={0.05} />
            <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.05} />
            <Battery x={40} y={90} rot={90} label="배터리" value={formatSI(v, "V")} />
            <Resistor x={210} y={90} rot={90} label="저항" value={formatSI(r, "Ω")} labelSide="left" color={bodyColor} />
            {ratio > 1 && (
              <g stroke={trace.power} strokeWidth={1.5} opacity={clamp(ratio - 0.6, 0.4, 1)}>
                <path d="M228 108q-5 -6 0 -12t0 -12t0 -12" />
                <path d="M239 108q-5 -6 0 -12t0 -12t0 -12" />
              </g>
            )}
            <Label x={125} y={136} color={trace.power}>
              P = {formatSI(p, "W")}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: 12, label: "전압 (V)" }}
            y={{ min: 0, max: 1.5, label: "전력 (W)" }}
            series={[{ fn: (x) => (x * x) / r, label: `${formatSI(r, "Ω")} 저항의 전력 P = V² ÷ R`, color: trace.power }]}
            lines={[{ y: rating.watts, label: `정격 ${rating.label}` }]}
            markers={[{ x: v, y: p, label: formatSI(p, "W"), color: trace.power }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="전압 V" value={v} onChange={setV} min={0} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="저항 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="저항의 정격 전력">
          <Segmented aria-label="저항의 정격 전력" size="sm" value={ratingId} onValueChange={setRatingId} options={RATINGS.map((x) => ({ value: x.value, label: x.label }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>전류 <Tex>{"I = V/R"}</Tex></>} value={formatSI(i, "A")} color={trace.current} />
        <Readout label={<>전력 <Tex>{"P = VI"}</Tex></>} value={formatSI(p, "W")} color={trace.power} />
        <Readout label="정격 전력 대비" value={percent(ratio)} sub={`정격 ${rating.name}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
