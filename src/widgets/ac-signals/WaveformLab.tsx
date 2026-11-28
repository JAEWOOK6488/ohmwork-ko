import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, formatSI, sig, tex, trace } from "@/lab"

type Shape = "sine" | "square" | "triangle"

/** The screen always shows the same 4 ms, so a higher frequency packs more cycles into it. */
const WINDOW_MS = 4

const volts = (v: number) => formatSI(v, "V")

/** The waveform as [time in ms, volts]. Square and triangle waves get exact corner points so edges stay sharp. */
function waveform(shape: Shape, amp: number, offset: number, freq: number, duty: number): [number, number][] {
  const period = 1000 / freq
  const pts: [number, number][] = []
  if (shape === "sine") {
    const n = 800
    for (let k = 0; k <= n; k++) {
      const t = (WINDOW_MS * k) / n
      pts.push([t, offset + amp * Math.sin((TAU * t) / period)])
    }
    return pts
  }
  if (shape === "triangle") {
    // a corner every quarter period: centre, top, centre, bottom … (the plot clips what runs past the window)
    const levels = [0, 1, 0, -1]
    for (let k = 0; (k - 1) * (period / 4) < WINDOW_MS; k++) pts.push([(k * period) / 4, offset + amp * levels[k % 4]])
    return pts
  }
  const hi = offset + amp
  const lo = offset - amp
  for (let k = 0; k * period < WINDOW_MS; k++) {
    const t0 = k * period
    const fall = t0 + duty * period
    pts.push([t0, hi], [fall, hi], [fall, lo], [t0 + period, lo])
  }
  return pts
}

/** A function generator feeding a scope: pick a shape, set amplitude / frequency / offset, read Vpp, RMS, period and mean. */
export function WaveformLab() {
  const [shape, setShape] = React.useState<Shape>("sine")
  const [amp, setAmp] = React.useState(3)
  const [freq, setFreq] = React.useState(500)
  const [offset, setOffset] = React.useState(0)
  const [dutyPct, setDutyPct] = React.useState(50)

  const duty = dutyPct / 100
  const points = React.useMemo(() => waveform(shape, amp, offset, freq, duty), [shape, amp, offset, freq, duty])

  const vmax = offset + amp
  const vmin = offset - amp
  // mean = the DC part; the AC part's RMS depends on the shape; the two add like the sides of a right triangle
  const mean = shape === "square" ? offset + amp * (2 * duty - 1) : offset
  const acRms = shape === "sine" ? amp / Math.SQRT2 : shape === "triangle" ? amp / Math.sqrt(3) : 2 * amp * Math.sqrt(duty * (1 - duty))
  const rms = Math.hypot(mean, acRms)
  const period = 1 / freq

  const unipolar = vmin >= -1e-9
  const rmsHint =
    amp === 0
      ? "직류의 실효값은 그 값 자체입니다."
      : Math.abs(mean) > 1e-9
        ? `그중 교류 성분 ${volts(acRms)}`
        : shape === "sine"
          ? "진폭 × 0.707"
          : shape === "triangle"
            ? "진폭 × 0.577"
            : "구형파: 진폭과 같음"

  let tone: "neutral" | "good" = "neutral"
  let note: React.ReactNode
  if (amp === 0) {
    note = `진폭이 0이면 파형은 평평한 선이 되며, 이것이 ${volts(offset)} 직류입니다. 전압은 더 이상 시간에 따라 변하지 않습니다.`
  } else if (unipolar && vmax <= 3.3 + 1e-9) {
    tone = "good"
    note = "전체 파형이 0–3.3 V 사이에 있고 음의 전압이 없어, 3.3 V 마이크로컨트롤러의 ADC 핀에 바로 입력할 수 있습니다."
  } else if (shape === "square") {
    note = `구형파는 한 주기 동안 ${sig(dutyPct, 3)}% 의 시간은 ${volts(vmax)}에 머물고, 나머지 시간은 ${volts(vmin)}에 머무르므로 평균값은 ${volts(mean)}。`
  } else if (unipolar) {
    note = `직류 바이어스가 파형 전체를 0 V 위로 들어 올려, 전압은 여전히 오르내리지만 극성은 더 이상 바뀌지 않습니다. 실효값 ${volts(rms)} 은 직류 성분까지 포함해 계산합니다.`
  } else if (offset !== 0) {
    note = `파형은 ${volts(offset)} 을 중심으로 위아래로 진동하며, 평균값이 바로 이 바이어스입니다. 실효값 ${volts(rms)} 은 직류와 교류 두 성분으로 합성됩니다.`
  } else if (shape === "sine") {
    note = (
      <>
        사인파의 실효값은 진폭의 0.707배입니다:<Tex>{String.raw`${tex.si(amp, "V")} \times 0.707 = ${tex.si(rms, "V")}`}</Tex>. 이는 저항에서 발생하는 열이 {volts(rms)} 의 직류와 같다는 뜻입니다.
      </>
    )
  } else {
    note = (
      <>
        삼각파의 실효값은 진폭의 0.577배입니다:<Tex>{String.raw`${tex.si(amp, "V")} \times 0.577 = ${tex.si(rms, "V")}`}</Tex>. 진폭이 같을 때 발생하는 열은 사인파보다 적습니다.
      </>
    )
  }

  return (
    <Lab
      title="파형 파라미터 실험대"
      hint="파형을 바꾸고 진폭, 주파수, 바이어스를 조절하세요. 두 개의 가로 점선은 파형의 최댓값과 최솟값이며, 간격이 피크-투-피크 값입니다. 세로 점선은 한 주기를 표시합니다."
      onReset={() => {
        setShape("sine")
        setAmp(3)
        setFreq(500)
        setOffset(0)
        setDutyPct(50)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW_MS, label: "시간 (ms)" }}
          y={{ min: -8, max: 8, label: "전압 (V)", ticks: [-8, -4, 0, 4, 8] }}
          series={[
            { points, label: "전압", color: trace.voltage },
            {
              points: [
                [0, mean],
                [WINDOW_MS, mean],
              ],
              label: "평균값",
              color: trace.second,
              dashed: true,
              width: 1.5,
            },
          ]}
          lines={amp > 0 ? [{ x: period * 1000, label: `주기 ${formatSI(period, "s")}` }, { y: vmax, label: `최댓값 ${volts(vmax)}` }, { y: vmin }] : []}
        />
      </LabStage>
      <LabControls>
        <ControlField label="파형">
          <Segmented
            aria-label="파형"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "sine", label: "사인파" },
              { value: "square", label: "구형파" },
              { value: "triangle", label: "삼각파" },
            ]}
          />
        </ControlField>
        <SliderField label="진폭(피크값)" value={amp} onChange={setAmp} min={0} max={5} step={0.05} unit="V" color={trace.voltage} />
        <SliderField label="주파수" value={freq} onChange={setFreq} min={250} max={2500} step={50} unit="Hz" />
        <SliderField label="직류 바이어스" value={offset} onChange={setOffset} min={-3} max={3} step={0.05} unit="V" color={trace.second} />
        <SliderField label="듀티 사이클(사각파에만 유효)" value={dutyPct} onChange={setDutyPct} min={5} max={95} step={1} unit="%" disabled={shape !== "square"} />
      </LabControls>
      <LabReadouts>
        <Readout label="피크-피크 값" value={volts(2 * amp)} sub={`${volts(vmin)} ~ ${volts(vmax)}`} color={trace.voltage} />
        <Readout label="실효값" value={volts(rms)} sub={rmsHint} />
        <Readout label="주기" value={formatSI(period, "s")} sub={<Tex>{`1/${tex.si(freq, "Hz")}`}</Tex>} />
        <Readout label="평균값" value={volts(mean)} sub={shape === "square" ? "듀티 사이클에 따라 변화" : "직류 바이어스와 같음"} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
