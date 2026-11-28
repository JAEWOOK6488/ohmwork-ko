import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, TAU, Wire, clamp, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

const RAIL = 5 // supply rails are ±5 V; the output cannot go past them
const AMP = 3 // input sine amplitude, volts
const PERIOD = 20 // ms (50 Hz)
const WINDOW = 40 // ms shown: two periods
const SAMPLES = 800

type Feed = "plus" | "minus"

const vin = (t: number) => AMP * Math.sin((TAU * t) / PERIOD)
const gainText = (a: number) => (a >= 10000 ? `${sig(a / 10000)} 만 배` : `${sig(a)} 배`)

/** An op-amp with no feedback: Vout = A·(V+ − V−), clipped at the rails. With A ≈ 100 000 that is a comparator. */
export function ComparatorLab() {
  const [vref, setVref] = React.useState(1)
  const [gain, setGain] = React.useState(100000)
  const [feed, setFeed] = React.useState<Feed>("plus")

  const output = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const diff = feed === "plus" ? vin(t) - vref : vref - vin(t)
      pts.push([t, clamp(gain * diff, -RAIL, RAIL)])
    }
    return pts
  }, [vref, gain, feed])

  // share of the time the signal is above the reference
  const above = vref >= AMP ? 0 : vref <= -AMP ? 1 : 0.5 - Math.asin(vref / AMP) / Math.PI
  const positive = feed === "plus" ? above : 1 - above
  const stuck = above === 0 || above === 1
  const linear = RAIL / gain

  let tone: "neutral" | "warn" = "neutral"
  let note: string
  if (gain < 1000) {
    tone = "warn"
    note = `개방 루프 이득은 단 ${gainText(gain)}: 입력 차가 ±${formatSI(linear, "V")} 에 이르러야 출력이 전원 레일에 닿으며, 파형은 여전히 입력의 모양을 띱니다. 실제 연산 증폭기의 이득은 10만 배 안팎이라, 이 전이 구간은 눈에 보이지 않을 만큼 좁습니다.`
  } else if (stuck) {
    note = `기준 전압${vref > 0 ? "입력의 최고점(+3 V)보다 높음" : "입력의 최저점(−3 V)보다 낮음"}: 두 입력단의 높낮이는 바뀌지 않으며, 출력은 계속 ${positive === 1 ? "+5 V" : "−5 V"}。`
  } else if (feed === "plus") {
    note = `Vin이 ${fixed(vref, 1)} V보다 높을 때 비반전 입력단(+)이 반전 입력단(−)보다 높아 출력이 +5 V로 뛰고, 낮으면 −5 V로 떨어집니다. 중간 상태는 없습니다.`
  } else {
    note = `신호를 반전 입력단(−)으로 옮김: Vin이 ${fixed(vref, 1)} V보다 높을 때 출력은 오히려 −5 V로 떨어지고, 낮을 때에야 +5 V가 됩니다.`
  }

  return (
    <Lab
      title="개방 루프 연산 증폭기를 비교기로 사용"
      hint="기준 전압을 끌어 보며 출력이 어디서 뒤집히는지 확인하고, 이어서 개방 루프 이득을 줄여 비교기처럼 동작하지 않는 이유를 확인해 보세요."
      onReset={() => {
        setVref(1)
        setGain(100000)
        setFeed("plus")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (134, 85): upper input (94, 71), lower input (94, 99), output (178, 85).
           * Supply pins leave the triangle's sloped edges at x = 134: top edge y ≈ 70, bottom edge y ≈ 100.
           */}
          <Schematic width={262} height={156} label="귀환이 없는 연산 증폭기: 한쪽 입력단에는 신호를, 다른 쪽에는 기준 전압을 연결">
            <Wire points={[[24, 71], [94, 71]]} />
            <Wire points={[[24, 99], [94, 99]]} />
            <Wire points={[[178, 85], [214, 85]]} />
            <Wire points={[[134, 45], [134, 70]]} />
            <Wire points={[[134, 100], [134, 125]]} />
            <Rail x={134} y={45} label="+5 V" />
            <path d="M126 125H142" />
            <Label x={134} y={142}>
              −5 V
            </Label>
            <OpAmp x={134} y={85} plusOnTop={feed === "plus"} />
            <Port x={24} y={71} color={trace.voltage} />
            <Port x={24} y={99} />
            <Port x={214} y={85} label="Vout" color={trace.second} />
            <Label x={56} y={62} color={trace.voltage}>
              Vin
            </Label>
            <Label x={56} y={118} muted>
              Vref = {fixed(vref, 1)} V
            </Label>
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "시간 (ms)" }}
            y={{ min: -6, max: 6, label: "전압 (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { fn: vin, label: "입력 Vin", color: trace.voltage },
              { fn: () => vref, label: "기준 Vref", color: trace.ref, dashed: true },
              { points: output, label: "출력 Vout", color: trace.second },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="기준 전압 Vref" value={vref} onChange={setVref} min={-4} max={4} step={0.1} format={(v) => `${fixed(v, 1)} V`} />
        <SliderField label="개방 루프 이득 A" value={gain} onChange={setGain} min={1} max={1000000} log format={gainText} />
        <ControlField label="신호 Vin 연결 위치">
          <Segmented
            aria-label="신호를 연결할 입력단"
            value={feed}
            onValueChange={setFeed}
            options={[
              { value: "plus", label: "비반전 입력단 +" },
              { value: "minus", label: "반전 입력단 −" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="개방 루프 이득" value={gainText(gain)} sub={`${fixed(dbV(gain), 0)} dB`} />
        <Readout label="포화되지 않는 입력 차" value={`±${formatSI(linear, "V")}`} sub="넘으면 전원 레일에 닿음" />
        <Readout label="출력이 양(+)인 시간" value={percent(positive)} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
