import * as React from "react"
import { Capacitor, ControlField, Inductor, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Source, TAU, Tex, Wire, fixed, formatSI, tex, trace } from "@/lab"

type Kind = "r" | "c" | "l" | "rc"

/** Fixed parts, the same values the lesson's worked examples use. */
const R = 1000
const C = 100e-9
const L = 10e-3
/** The source: 1 V peak. */
const VP = 1
/** The current trace is drawn at 3/4 height so it stays visible when it lies on top of the voltage. */
const I_DRAWN = 0.75
const N = 400

const ohms = (v: number) => formatSI(v, "Ω")

/** One element across an AC source: who peaks first, the voltage or the current, and by how much. */
export function ImpedancePhaseLab() {
  const [kind, setKind] = React.useState<Kind>("c")
  const [freq, setFreq] = React.useState(1000)

  const xc = 1 / (TAU * freq * C)
  const xl = TAU * freq * L
  // |Z| and how far the current runs ahead of the voltage (degrees; negative = behind)
  const z = kind === "r" ? R : kind === "c" ? xc : kind === "l" ? xl : Math.hypot(R, xc)
  const lead = kind === "r" ? 0 : kind === "c" ? 90 : kind === "l" ? -90 : (Math.atan2(xc, R) * 180) / Math.PI
  const ip = VP / z

  const { v, i } = React.useMemo(() => {
    const v: [number, number][] = []
    const i: [number, number][] = []
    const rad = (lead * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods
      v.push([x, Math.sin(TAU * x)])
      i.push([x, I_DRAWN * Math.sin(TAU * x + rad)])
    }
    return { v, i }
  }, [lead])

  const hz = formatSI(freq, "Hz")
  const amps = formatSI(ip, "A")
  const phaseText = lead === 0 ? "동위상" : `전류${lead > 0 ? "앞섬" : "뒤짐"} ${fixed(Math.abs(lead), kind === "rc" ? 1 : 0)}°`
  const nearShort = z < 5

  let note: React.ReactNode
  if (kind === "r") {
    note = `저항: 전류와 전압이 동시에 마루에 도달합니다. 주파수가 어떻게 변하든 임피던스는 ${ohms(R)}，전류 최댓값도 모두 ${amps}。`
  } else if (kind === "c") {
    note = nearShort
      ? `커패시터: ${hz} 일 때 용량 리액턴스는 ${ohms(xc)}，이 정도로 높은 주파수에서는 거의 단락과 같아서 1 V로 ${amps} 의 전류가 흐릅니다. 위상 관계는 그대로이며, 전류는 여전히 90° 앞섭니다.`
      : `커패시터: 전류가 전압보다 4분의 1주기 먼저 마루에 도달합니다(90° 앞섬).${hz} 일 때 용량 리액턴스 ${ohms(xc)}，전류 최댓값 ${amps}。`
  } else if (kind === "l") {
    note = nearShort
      ? `인덕터: ${hz} 일 때 유도 리액턴스는 ${ohms(xl)}，이 정도로 낮은 주파수에서는 거의 도선과 같아서 1 V로 ${amps} 의 전류가 흐릅니다. 위상 관계는 그대로이며, 전류는 여전히 90° 뒤처집니다.`
      : `인덕터: 전류가 전압보다 4분의 1주기 늦게 마루에 도달합니다(90° 뒤짐).${hz} 일 때 유도 리액턴스 ${ohms(xl)}，전류 최댓값 ${amps}。`
  } else {
    note =
      xc > 3 * R
        ? `용량 리액턴스 ${ohms(xc)} 가 저항보다 훨씬 커서 전체 임피던스 ${ohms(z)} 은 주로 커패시터에 의해 결정됩니다. 전류는 ${fixed(lead, 1)}° 앞섭니다. 전체적으로 커패시터에 더 가깝습니다.`
        : xc < R / 3
          ? `용량 리액턴스는 ${ohms(xc)}에 불과해 저항보다 훨씬 작고, 전체 임피던스 ${ohms(z)} 는 거의 저항과 같습니다. 전류는 겨우 ${fixed(lead, 1)}° 앞설 뿐입니다. 전체적으로 저항에 더 가깝습니다.`
          : (
            <>
              직렬로 연결한 뒤의 임피던스는 <Tex>{String.raw`\sqrt{R^2 + X_C^2} = ${tex.si(z, "Ω")}`}</Tex>，단순 합이 아닌 {ohms(R + xc)}입니다. 전류는 {fixed(lead, 1)}° 앞서며, 저항의 0°와 커패시터의 90° 사이에 놓입니다.
            </>
          )
  }

  /*
   * Schematic, 250 × 185. Loop: top wire y=50, bottom wire y=170.
   *   source  centre (40, 110) rot 90 → terminals (40, 80) and (40, 140); labels to its right, inside the loop (x ≥ 62)
   *   element centre (180, 110) rot 90 → terminals (180, 80) and (180, 140); labels to its right (x ≥ 195)
   *   RC only: R centre (110, 50) → terminals (80, 50) and (140, 50); labels above (baselines y=20 and 35)
   */
  const element =
    kind === "l" ? (
      <Inductor x={180} y={110} rot={90} label="L" value={formatSI(L, "H")} />
    ) : kind === "r" ? (
      <Resistor x={180} y={110} rot={90} label="R" value={ohms(R)} />
    ) : (
      <Capacitor x={180} y={110} rot={90} label="C" value={formatSI(C, "F")} />
    )

  return (
    <Lab
      title="전압과 전류, 누가 먼저 마루에 도달할까"
      hint="다른 소자를 교류 신호원에 연결하고, 두 곡선의 마루(점)가 어느 쪽이 앞서는지 비교해 보세요. 이어서 주파수를 바꿔 전류의 크기와 위상이 각각 어떻게 변하는지 확인하세요."
      onReset={() => {
        setKind("c")
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={185} label="교류 신호원과 측정 소자가 연결된 회로">
            {kind === "rc" ? (
              <>
                <Wire
                  points={[
                    [40, 80],
                    [40, 50],
                    [80, 50],
                  ]}
                />
                <Wire
                  points={[
                    [140, 50],
                    [180, 50],
                    [180, 80],
                  ]}
                />
                <Resistor x={110} y={50} label="R" value={ohms(R)} />
              </>
            ) : (
              <Wire
                points={[
                  [40, 80],
                  [40, 50],
                  [180, 50],
                  [180, 80],
                ]}
              />
            )}
            <Wire
              points={[
                [180, 140],
                [180, 170],
                [40, 170],
                [40, 140],
              ]}
            />
            <Source x={40} y={110} rot={90} kind="ac" label="신호원" value="최댓값 1 V" />
            {element}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 2, label: "시간 (주기)", ticks: [0, 0.5, 1, 1.5, 2] }}
            y={{ min: -1.25, max: 1.25, label: "전압과 전류 (각각 자체 최댓값으로 정규화)", ticks: [-1, 0, 1] }}
            series={[
              { points: v, label: `전압, 최댓값 ${formatSI(VP, "V")}`, color: trace.voltage },
              { points: i, label: `전류, 최댓값 ${amps}`, color: trace.current, dashed: true },
            ]}
            markers={[
              { x: 1.25, y: 1, color: trace.voltage },
              { x: 1.25 - lead / 360, y: I_DRAWN, color: trace.current },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="신호원에 연결된 부품">
          <Segmented
            aria-label="신호원에 연결된 부품"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "r", label: "저항" },
              { value: "c", label: "커패시터" },
              { value: "l", label: "인덕터" },
              { value: "rc", label: "RC 직렬" },
            ]}
          />
        </ControlField>
        <SliderField label="주파수 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
      </LabControls>
      <LabReadouts>
        <Readout label="임피던스 크기 |Z|" value={ohms(z)} sub={kind === "rc" ? <Tex>{String.raw`\sqrt{R^2 + X_C^2}`}</Tex> : kind === "c" ? "용량 리액턴스 Xc" : kind === "l" ? "유도 리액턴스 XL" : "저항 R"} />
        <Readout label="전류 피크" value={amps} sub={<Tex>{String.raw`1\,\mathrm{V} / |Z|`}</Tex>} color={trace.current} />
        <Readout label="위상" value={phaseText} sub={lead === 0 ? "파봉이 동시에 도달" : lead > 0 ? "전류의 파봉이 먼저 도달" : "전류의 파봉이 나중에 도달"} />
      </LabReadouts>
      <LabNote tone={nearShort ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
