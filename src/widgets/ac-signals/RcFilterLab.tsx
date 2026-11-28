import * as React from "react"
import { Capacitor, ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

type Kind = "lp" | "hp"

const DB_FLOOR = -60
const N = 400

/** A large multiple in words a reader can take in: "63 倍", "1.9 万倍". */
function many(x: number): string {
  return x >= 1e4 ? `${sig(x / 1e4, 2)} 만 배` : `${sig(x, 2)} 배`
}

/** |Vout / Vin| and the phase of Vout relative to Vin (degrees) for a first-order RC filter at f / fc = u. */
function response(kind: Kind, u: number) {
  const gain = (kind === "lp" ? 1 : u) / Math.hypot(1, u)
  const phase = ((kind === "lp" ? -Math.atan(u) : Math.atan(1 / u)) * 180) / Math.PI
  return { gain, phase }
}

/** First-order RC low-pass / high-pass: the Bode plot with the input frequency on it, and what the output looks like in time. */
export function RcFilterLab() {
  const [kind, setKind] = React.useState<Kind>("lp")
  const [r, setR] = React.useState(1500)
  const [c, setC] = React.useState(100e-9)
  const [freq, setFreq] = React.useState(1000)

  const fc = 1 / (TAU * r * c)
  const u = freq / fc
  const { gain, phase } = response(kind, u)
  const gainDb = dbV(gain)
  // rounded for display; "|| 0" turns −0 into 0 so a flat response never reads "−0.0"
  const dbShown = Math.round(gainDb * 10) / 10 || 0
  const phaseShown = Math.round(phase * 10) / 10 || 0

  const { vin, vout } = React.useMemo(() => {
    const vin: [number, number][] = []
    const vout: [number, number][] = []
    const rad = (phase * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods of the input
      vin.push([x, Math.sin(TAU * x)])
      vout.push([x, gain * Math.sin(TAU * x + rad)])
    }
    return { vin, vout }
  }, [gain, phase])

  const hz = formatSI(freq, "Hz")
  const fcText = formatSI(fc, "Hz")
  const times = gain >= 0.001 ? `${sig(gain, 3)} 배` : "0.001배 미만"
  const left = gain >= 0.001 ? `입력의 ${sig(gain, 3)} 배` : "입력의 천분의 일도 안 됩니다"
  const passed = gain > 0.9995 ? "출력과 입력이 거의 같은 크기입니다" : `출력은 입력의 ${percent(gain, 1)}`
  const lp = kind === "lp"
  // how far the input is from the cut-off, on the side where this filter attenuates
  const into = lp ? u : 1 / u

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (into <= 0.2) {
    tone = "good"
    note = lp
      ? `${hz} 차단 주파수보다 훨씬 낮을 때 ${fcText}: 커패시터의 용량 리액턴스가 저항보다 훨씬 커서 신호가 거의 그대로 통과합니다,${passed}。`
      : `${hz} 차단 주파수보다 훨씬 높을 때 ${fcText}: 커패시터의 용량 리액턴스가 저항보다 훨씬 작아서 신호가 거의 그대로 통과합니다,${passed}。`
  } else if (into < 5) {
    note = `${hz} 차단 주파수 ${fcText} 부근: 출력은 입력의 ${times}（${fixed(dbShown, 1)} dB), 그리고${lp ? "뒤짐" : "앞섬"} ${fixed(Math.abs(phase), 0)}°. 정확히 차단 주파수에서는 0.707배, 45°입니다.`
  } else {
    tone = "warn"
    note = lp
      ? `${hz} 은 차단 주파수 ${fcText} 의 ${many(u)}, 출력${left}. 이 구간에서 주파수가 10배 높아지면 출력은 1/10(−20 dB)로 줄어듭니다.`
      : `차단 주파수 ${fcText} 은 ${hz} 의 ${many(1 / u)}, 출력${left}. 이 구간에서 주파수가 10배 낮아지면 출력은 1/10(−20 dB)로 줄어듭니다.`
  }

  /*
   * Schematic, 270 × 160. Signal path along y=50.
   *   Vin port (30, 50), name above it
   *   series part centre (100, 50) → terminals (70, 50) and (130, 50); labels above (baselines y≈20 and 35)
   *   output node (170, 50); Vout port (230, 50), name above it
   *   shunt part centre (170, 100) rot 90 → terminals (170, 70) and (170, 130); labels to its right (x ≥ 186)
   *   ground hangs from (170, 130) down to y=148
   */
  const rText = formatSI(r, "Ω")
  const cText = formatSI(c, "F")

  return (
    <Lab
      title="RC 필터 실험대"
      hint="입력 주파수를 드래그하면 점이 곡선을 따라 움직입니다. 이어서 R 또는 C를 바꾸어 보며 차단 주파수 fc(세로 점선, 곡선이 여기서 −3 dB까지 떨어짐) 부근이 어떻게 이동하는지 확인하세요."
      onReset={() => {
        setKind("lp")
        setR(1500)
        setC(100e-9)
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={270} height={160} label={lp ? "RC 저역 통과 필터: 저항은 신호 경로에 직렬로 연결하고, 커패시터는 출력에서 접지로 연결" : "RC 고역 통과 필터: 커패시터는 신호 경로에 직렬로 연결하고, 저항은 출력에서 접지로 연결"}>
            <Wire
              points={[
                [30, 50],
                [70, 50],
              ]}
            />
            <Wire
              points={[
                [130, 50],
                [230, 50],
              ]}
            />
            <Wire
              points={[
                [170, 50],
                [170, 70],
              ]}
            />
            {lp ? (
              <>
                <Resistor x={100} y={50} label="R" value={rText} />
                <Capacitor x={170} y={100} rot={90} label="C" value={cText} />
              </>
            ) : (
              <>
                <Capacitor x={100} y={50} label="C" value={cText} />
                <Resistor x={170} y={100} rot={90} label="R" value={rText} />
              </>
            )}
            <Junction x={170} y={50} />
            <Ground x={170} y={130} />
            <Port x={30} y={50} label="Vin" side="top" />
            <Port x={230} y={50} label="Vout" side="top" color={trace.voltage} />
          </Schematic>
          <Plot
            height={230}
            x={{ min: 10, max: 1e6, log: true, label: "주파수 (Hz)" }}
            y={{ min: DB_FLOOR, max: 10, label: "이득 (dB)", ticks: [-60, -40, -20, 0] }}
            series={[{ fn: (f) => dbV(response(kind, f / fc).gain), label: "출력 ÷ 입력", color: trace.voltage }]}
            lines={[{ x: fc, label: `fc ${fcText}` }]}
            markers={[
              { x: fc, y: -3.01, color: trace.ref },
              { x: freq, y: Math.max(gainDb, DB_FLOOR), color: trace.voltage },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="필터 종류">
          <Segmented
            aria-label="필터 종류"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "lp", label: "저역 통과" },
              { value: "hp", label: "고역 통과" },
            ]}
          />
        </ControlField>
        <SliderField label="입력 주파수 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" color={trace.voltage} />
        <SliderField label="저항 R" value={r} onChange={setR} min={100} max={100e3} log snap="E12" unit="Ω" />
        <SliderField label="커패시터 C" value={c} onChange={setC} min={1e-9} max={10e-6} log snap="E12" unit="F" />
      </LabControls>
      <LabStage>
        <Plot
          height={200}
          x={{ min: 0, max: 2, label: "시간 (입력 신호의 주기)", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.2, max: 1.2, label: "전압 (V)", ticks: [-1, -0.5, 0, 0.5, 1] }}
          series={[
            { points: vin, label: "입력 Vin, 피크 1 V", color: trace.ref, dashed: true },
            { points: vout, label: `출력 Vout, 피크 ${formatSI(gain, "V")}`, color: trace.voltage },
          ]}
        />
      </LabStage>
      <LabReadouts>
        <Readout label="차단 주파수 fc" value={fcText} sub={<Tex>{String.raw`1/(2\pi RC)`}</Tex>} />
        <Readout label="이득" value={times} sub={`${fixed(dbShown, 1)} dB`} color={trace.voltage} />
        <Readout label="위상차" value={`${fixed(phaseShown, 1)}°`} sub={phaseShown === 0 ? "거의 동위상" : phaseShown < 0 ? "출력이 입력보다 뒤처짐" : "출력이 입력보다 앞섬"} />
        <Readout label="시간 상수 RC" value={formatSI(r * c, "s")} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
