import * as React from "react"
import { ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, clamp, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const RAIL = 5 // ±5 V supply, output swings rail to rail
const WINDOW = 2 // ms: two periods of a 1 kHz sine
const SAMPLES = 400

type Mode = "inv" | "non" | "fol"

/** Inverting / non-inverting / follower: gain set by two resistors, output clipped at the supply rails. */
export function OpampGainLab() {
  const [mode, setMode] = React.useState<Mode>("inv")
  const [rf, setRf] = React.useState(47e3)
  const [rin, setRin] = React.useState(10e3)
  const [amp, setAmp] = React.useState(0.5)

  const gain = mode === "inv" ? -rf / rin : mode === "non" ? 1 + rf / rin : 1
  const ideal = Math.abs(gain) * amp
  const clipping = ideal > RAIL + 1e-9
  const peak = Math.min(ideal, RAIL)

  const { input, wanted, output } = React.useMemo(() => {
    const input: [number, number][] = []
    const wanted: [number, number][] = []
    const output: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const vi = amp * Math.sin(TAU * t)
      input.push([t, vi])
      wanted.push([t, gain * vi])
      output.push([t, clamp(gain * vi, -RAIL, RAIL)])
    }
    return { input, wanted, output }
  }, [gain, amp])

  let tone: "neutral" | "bad" = "neutral"
  let note: React.ReactNode
  if (clipping) {
    tone = "bad"
    note = `출력은 원래 ±${formatSI(ideal, "V")}까지 가야 하지만, 전원은 ±5 V뿐이라 넘는 부분이 잘렸습니다(클리핑 왜곡). 입력 진폭을 줄이거나 이득을 낮추세요.`
  } else if (mode === "inv") {
    note =
      rf < rin ? (
        <>
          이득 <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = ${tex.num(sig(gain))}`}</Tex>: Rf가 Rin보다 작아서 출력이 입력보다 작습니다. 반전 증폭기는 감쇠기로도 쓸 수 있습니다.
        </>
      ) : (
        <>
          이득 <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = -\frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>: 출력은 입력의 {sig(-gain)} 배이며, 위상이 뒤집힙니다.
        </>
      )
  } else if (mode === "non") {
    note = (
      <>
        이득 <Tex>{String.raw`= 1 + \frac{R_f}{R_{\mathrm{in}}} = 1 + \frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>: 출력은 입력과 같은 위상이며, 최소 이득도 1입니다.
      </>
    )
  } else {
    note = "출력이 입력을 그대로 따라갑니다: 이득은 1이라 전압은 증폭하지 않고, 신호원 대신 전류를 공급하는 역할만 합니다. 이 회로에서는 Rf와 Rin이 필요 없습니다."
  }

  const rfText = formatSI(rf, "Ω")
  const rinText = formatSI(rin, "Ω")

  return (
    <Lab
      title="연산 증폭기 증폭 회로 실험대"
      hint="회로를 전환하고 Rf와 Rin을 조정해 이득을 바꾸세요. 그다음 입력 진폭을 키워 출력이 전원 레일에 닿을 때까지 해 보세요."
      onReset={() => {
        setMode("inv")
        setRf(47e3)
        setRin(10e3)
        setAmp(0.5)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (180, 110), − on top: − (140, 96), + (140, 124), output (224, 110).
           * Feedback path leaves the output at (234, 110), runs along y = 50 and comes down to the − node (130, 96).
           * Rin (90, 96): ends (60, 96) and (120, 96). Rf (180, 50): ends (150, 50) and (210, 50).
           * The two modes swap what sits on Rin's left end (40, 96) and on the + input (≈ 100–110, 124).
           */}
          <Schematic width={300} height={170} label={mode === "inv" ? "반전 증폭 회로" : mode === "non" ? "비반전 증폭 회로" : "전압 팔로워"}>
            <OpAmp x={180} y={110} />
            <Wire points={[[224, 110], [256, 110]]} />
            <Junction x={234} y={110} />
            <Port x={256} y={110} label="Vout" color={trace.voltage} />
            {mode === "fol" ? (
              <Wire points={[[140, 96], [130, 96], [130, 50], [234, 50], [234, 110]]} />
            ) : (
              <>
                <Wire points={[[120, 96], [140, 96]]} />
                <Wire points={[[130, 96], [130, 50], [150, 50]]} />
                <Wire points={[[210, 50], [234, 50], [234, 110]]} />
                <Junction x={130} y={96} />
                <Resistor x={180} y={50} label="Rf" value={rfText} />
                <Resistor x={90} y={96} label="Rin" value={rinText} />
              </>
            )}
            {mode === "inv" ? (
              <>
                <Wire points={[[40, 96], [60, 96]]} />
                <Port x={40} y={96} label="Vin" side="top" color={trace.second} />
                <Wire points={[[140, 124], [110, 124], [110, 134]]} />
                <Ground x={110} y={134} />
                <Label x={138} y={116} anchor="end" muted>
                  가상 접지
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[100, 124], [140, 124]]} />
                <Port x={100} y={124} label="Vin" side="left" color={trace.second} />
              </>
            )}
            {mode === "non" && (
              <>
                <Wire points={[[60, 96], [40, 96], [40, 106]]} />
                <Ground x={40} y={106} />
              </>
            )}
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "시간 (ms)" }}
            y={{ min: -7.5, max: 7.5, label: "전압 (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { points: input, label: "입력 Vin", color: trace.second, dashed: true },
              { points: output, label: "출력 Vout", color: trace.voltage },
              ...(clipping ? [{ points: wanted, label: "원래 나와야 할 출력", color: trace.voltage, dashed: true, width: 1.25 }] : []),
              {
                points: [
                  [0, RAIL],
                  [WINDOW, RAIL],
                ],
                label: "전원 레일 ±5 V",
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
              {
                points: [
                  [0, -RAIL],
                  [WINDOW, -RAIL],
                ],
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="회로">
          <Segmented
            aria-label="회로 유형"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "inv", label: "역위상" },
              { value: "non", label: "동위상" },
              { value: "fol", label: "팔로워" },
            ]}
          />
        </ControlField>
        <SliderField label="입력 진폭(피크)" value={amp} onChange={setAmp} min={0.1} max={3} step={0.1} unit="V" color={trace.second} />
        <SliderField label="귀환 저항 Rf" value={rf} onChange={setRf} min={1e3} max={1e6} log snap="E12" unit="Ω" disabled={mode === "fol"} />
        <SliderField label="입력 저항 Rin" value={rin} onChange={setRin} min={1e3} max={100e3} log snap="E12" unit="Ω" disabled={mode === "fol"} />
      </LabControls>
      <LabReadouts>
        <Readout label="전압 이득" value={`${sig(gain)} 배`} sub={`${fixed(dbV(Math.abs(gain)), 1)} dB${gain < 0 ? "，반전" : ""}`} />
        <Readout label="출력 피크" value={formatSI(peak, "V")} color={trace.voltage} sub={clipping ? `원래는 ${formatSI(ideal, "V")}` : undefined} />
        <Readout label="입력 임피던스" value={mode === "inv" ? rinText : "매우 높음"} sub={mode === "inv" ? "신호원이 Rin을 구동해야 함" : "신호가 비반전 입력단에 직접 들어감"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
