import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const A0 = 1e5 // open-loop gain at DC: 100 dB, typical for all three parts

const PARTS = {
  LM358: 1e6,
  TL072: 3e6,
  NE5532: 10e6,
} as const
type Part = keyof typeof PARTS

/**
 * Gain–bandwidth trade-off of a non-inverting amplifier built on a one-pole op-amp:
 * A(f) = A0 / (1 + j·f/fp), fp = GBW / A0, closed loop = A / (1 + A/G).
 */
export function GainBandwidthLab() {
  const [gain, setGain] = React.useState(100)
  const [part, setPart] = React.useState<Part>("LM358")

  const gbw = PARTS[part]
  const fp = gbw / A0
  const dc = A0 / (1 + A0 / gain) // a hair under the set gain, because A0 is finite
  const fc = fp * (1 + A0 / gain) // −3 dB point ≈ GBW / gain
  const openLoop = (f: number) => dbV(A0 / Math.hypot(1, f / fp))
  const closedLoop = (f: number) => dbV(dc / Math.hypot(1, f / fc))
  const at20k = dc / Math.hypot(1, 20e3 / fc)
  const audioOk = fc >= 20e3

  return (
    <Lab
      title="이득이 높을수록 대역폭이 좁아짐"
      hint="이득을 높여 가며 평탄한 구간이 어떻게 짧아지는지 보고, 그다음 더 빠른 연산 증폭기로 바꿔 보세요."
      onReset={() => {
        setGain(100)
        setPart("LM358")
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 10, max: 1e8, log: true, label: "주파수 (Hz)" }}
          y={{ min: -20, max: 120, label: "이득 (dB)", ticks: [-20, 0, 20, 40, 60, 80, 100, 120] }}
          series={[
            { fn: openLoop, label: "연산 증폭기 자체의 개루프 이득", color: trace.ref, dashed: true },
            { fn: closedLoop, label: "증폭기로 구성했을 때의 이득", color: trace.voltage },
          ]}
          // the dot is the −3 dB point; its value is in the readout (a label here would sit on the open-loop line)
          markers={[{ x: fc, y: dbV(dc) - 3, color: trace.voltage }]}
          lines={[{ x: 20e3, label: "20 kHz" }]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="설정된 이득" value={gain} onChange={setGain} min={1} max={1000} log format={(v) => `${sig(v)} 배`} color={trace.voltage} />
        <ControlField label="연산 증폭기 모델">
          <Segmented
            aria-label="연산 증폭기 모델"
            value={part}
            onValueChange={setPart}
            options={[
              { value: "LM358", label: "LM358" },
              { value: "TL072", label: "TL072" },
              { value: "NE5532", label: "NE5532" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="이득 대역폭 곱 GBW" value={formatSI(gbw, "Hz")} sub={part} />
        <Readout label="설정된 이득" value={`${sig(gain)} 배`} sub={`${fixed(dbV(gain), 1)} dB`} />
        <Readout label="대역폭 (−3 dB)" value={formatSI(fc, "Hz")} color={trace.voltage} sub="≈ GBW ÷ 이득" />
        <Readout label="20 kHz에서의 실제 이득" value={`${sig(at20k)} 배`} />
      </LabReadouts>
      <LabNote tone={audioOk ? "neutral" : "warn"}>
        {audioOk ? (
          <>
            <Tex>{String.raw`${tex.num(sig(gain))} \times ${tex.si(fc, "Hz")} \approx ${tex.si(gbw, "Hz")}`}</Tex>
            : 이득과 대역폭의 곱은 거의 일정합니다. 대역폭 안에서는 이득이 평탄하고, 대역폭을 넘으면 개루프 이득 곡선을 따라 떨어집니다.
          </>
        ) : (
          `대역폭이 ${formatSI(fc, "Hz")}에 불과해 20 kHz에 미치지 못합니다: 오디오 고음이 여기서는 ${sig(at20k)}배만 증폭되고, 목표인 ${sig(gain)}배가 아닙니다. GBW가 더 높은 연산 증폭기로 바꾸거나 두 단으로 나누어 증폭하세요.`
        )}
      </LabNote>
    </Lab>
  )
}
