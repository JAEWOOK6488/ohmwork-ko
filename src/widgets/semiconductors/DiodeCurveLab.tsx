import * as React from "react"
import { Battery, ControlField, Diode, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, diodeCurrent, fixed, formatSI, sig, solveDiodeLoop, tex, trace } from "@/lab"

type Kind = "si" | "schottky"

/*
 * Shockley parameters. Silicon follows the 1N4148 SPICE model (Is 2.5 nA,
 * n 1.75 → n·Vt 45 mV): 0.58 V at 1 mA, 0.68 V at 10 mA, 0.79 V at 100 mA.
 * The Schottky is a generic small rectifier: 0.21 / 0.28 / 0.34 V at the same
 * currents, and 200 times the leakage.
 */
const DIODES: Record<Kind, { name: string; variant: "diode" | "schottky"; is: number; nVt: number }> = {
  si: { name: "실리콘 다이오드", variant: "diode", is: 2.5e-9, nVt: 0.045 },
  schottky: { name: "쇼트키", variant: "schottky", is: 5e-7, nVt: 0.028 },
}

/*
 * The plot's x axis is stretched the way textbooks draw diode curves: the
 * reverse half spans 10 V, the forward half 1 V. Axis position u is −1…1.
 */
const fromAxis = (u: number) => (u < 0 ? u * 10 : u)
const toAxis = (v: number) => (v < 0 ? v / 10 : v)

/** A source (either polarity) behind a resistor feeds a diode: the I–V curve, the load line and where they meet. */
export function DiodeCurveLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [kind, setKind] = React.useState<Kind>("si")
  const d = DIODES[kind]

  const { vd, id } = solveDiodeLoop(vs, r, d.is, d.nVt)
  const vr = vs - vd
  const pr = id * id * r
  const conducting = id > 2e-4
  const hotResistor = pr > 0.25

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: React.ReactNode
  if (vs === 0) {
    note = "전원 전압이 0이면 회로에 전류가 흐르지 않습니다. 오른쪽으로 드래그하면 순방향, 왼쪽으로 드래그하면 역방향입니다."
  } else if (vs < 0) {
    note =
      kind === "si"
        ? `역방향 차단:${fixed(-vs, 1)} V의 전원 전압이 전부 다이오드에 걸리고, 누설 전류는 ${formatSI(-id, "A")}, 파란 점은 움직이지 않습니다. 1N4148 같은 실리콘 다이오드는 약 100 V에서 항복합니다.`
        : `역방향 차단 상태이지만 누설 전류는 ${formatSI(-id, "A")}로, 실리콘 다이오드의 200배입니다. 순방향 전압 강하가 낮은 대신 누설 전류가 크고 내압이 낮습니다(SS14는 40 V뿐).`
  } else if (!conducting) {
    note = `다이오드 양단 전압이 ${fixed(vd, 2)} V뿐이라 문턱 전압보다 낮아, 전류는 ${formatSI(id, "A")}에 불과하여 거의 도통되지 않습니다.`
  } else {
    tone = "good"
    note = (
      <>
        순방향 도통: 다이오드에서 {fixed(vd, 2)} V 강하되고, 나머지 {fixed(vr, 2)} V는 저항에 걸립니다. 전류는 저항이 결정합니다:
        <Tex>{String.raw`\frac{${fixed(vs, 1)}\,\mathrm{V} - ${fixed(vd, 2)}\,\mathrm{V}}{${tex.si(r, "Ω")}} = ${tex.si(id, "A")}`}</Tex>。
        {hotResistor && `저항의 소비 전력에 유의하세요: ${formatSI(pr, "W")}, 일반 1/4 W 저항은 타 버립니다.`}
      </>
    )
    if (hotResistor) tone = "warn"
  }

  return (
    <Lab
      title="다이오드 전압-전류 특성 실험대"
      hint="전원 전압을 양에서 음으로 드래그하여 점(동작점)이 곡선을 따라 어떻게 이동하는지 확인하세요. 이후 쇼트키 다이오드와 비교해 보세요."
      onReset={() => {
        setVs(5)
        setR(330)
        setKind("si")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: terminals (40,70) / (40,130); + on top when vs ≥ 0, flipped when negative.
           * Resistor (135,40): terminals (105,40) / (165,40).
           * Diode (230,100) vertical: anode (230,70), cathode (230,130).
           */}
          <Schematic width={280} height={190} label="전원이 저항을 거쳐 다이오드에 연결된 회로">
            <Wire points={[[40, 70], [40, 40], [105, 40]]} current={id} scale={0.05} />
            <Wire points={[[165, 40], [230, 40], [230, 70]]} current={id} scale={0.05} />
            <Wire points={[[230, 130], [230, 160], [40, 160], [40, 130]]} current={id} scale={0.05} />
            <Battery x={40} y={100} rot={vs >= 0 ? 90 : 270} label={vs < 0 ? "전원(역접속)" : "전원"} value={`${fixed(Math.abs(vs), 1)} V`} />
            <Resistor x={135} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Diode x={230} y={100} rot={90} variant={d.variant} label={d.name} value={`${fixed(vd, 2)} V`} labelSide="left" />
            <Label x={135} y={180} color={trace.current}>
              I = {formatSI(id, "A")}
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              samples={400}
              ariaLabel="다이오드의 전압-전류 특성 곡선, 부하선, 동작점"
              x={{ min: -1, max: 1, ticks: [-1, -0.5, 0, 0.5, 1], format: (u) => sig(fromAxis(u), 2), label: "다이오드 양단 전압 (V)" }}
              y={{ min: -20, max: 100, ticks: [-20, 0, 20, 40, 60, 80, 100], format: (v) => sig(v, 3), label: "전류 (mA)" }}
              series={[
                {
                  // stop a little above the frame: the exponential reaches astronomical values at 1 V
                  fn: (u) => {
                    const ma = diodeCurrent(fromAxis(u), d.is, d.nVt) * 1000
                    return ma > 200 ? Number.NaN : ma
                  },
                  label: `${d.name}의 전압-전류 특성`,
                  color: trace.current,
                },
                {
                  // drawn only on the side the source is on, where it meets the curve
                  fn: (u) => ((vs >= 0 ? u >= 0 : u <= 0) ? ((vs - fromAxis(u)) / r) * 1000 : Number.NaN),
                  label: "부하선(전원과 저항)",
                  color: trace.ref,
                  dashed: true,
                },
              ]}
              markers={[{ x: toAxis(vd), y: id * 1000, label: `${fixed(vd, vs < 0 ? 1 : 2)} V，${formatSI(id, "A")}`, color: trace.current }]}
              lines={[
                { x: -1, label: "역방향" },
                { x: 0, label: "순방향" },
              ]}
            />
            <p className="mt-1 text-caption text-muted-foreground">가로축 양쪽의 눈금이 다릅니다: 역방향은 한 칸당 5 V, 순방향은 한 칸당 0.5 V입니다.</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="전원 전압" value={vs} onChange={setVs} min={-10} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="직렬 저항 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="다이오드 종류">
          <Segmented
            aria-label="다이오드 종류"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "si", label: "실리콘 다이오드" },
              { value: "schottky", label: "쇼트키" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="다이오드 양단 전압" value={`${fixed(vd, 2)} V`} color={trace.voltage} />
        <Readout label="전류" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="저항 양단 전압" value={`${fixed(vr, 2)} V`} />
        <Readout label="상태" value={vs < 0 ? "역방향 차단" : conducting ? "순방향 도통" : "비도통"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
