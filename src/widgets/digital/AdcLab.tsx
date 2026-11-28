import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

const VREF = 3.3
/** The input: a sine centred in the ADC's range, 0.15 V … 3.15 V. */
const OFFSET = 1.65
const AMPLITUDE = 1.5
/** Time on screen, seconds. Fixed, so a faster signal simply shows more cycles. */
const SPAN = 0.01

const INITIAL = { bits: 4, fs: 4000, fin: 300 }

/**
 * Sampling and quantising a sine: the sample rate sets how wide the steps are,
 * the resolution how tall. Push the input past half the sample rate and the
 * samples trace out a slower sine that was never there.
 */
export function AdcLab() {
  const [bits, setBits] = React.useState(INITIAL.bits)
  const [fs, setFs] = React.useState(INITIAL.fs)
  const [fin, setFin] = React.useState(INITIAL.fin)

  const levels = 2 ** bits
  const lsb = VREF / levels
  // always in millivolts, so 12 bits reads 0.806 mV like the lesson's worked example
  const lsbText = `${sig(lsb * 1000, 3)} mV`
  const nyquist = fs / 2
  const perCycle = fs / fin
  const aliasing = fin >= nyquist
  // the samples of a sine at fin are the same as those of a sine at fin − k·fs
  const fAlias = fin - Math.round(fin / fs) * fs

  const model = React.useMemo(() => {
    const vin = (t: number) => OFFSET + AMPLITUDE * Math.sin(TAU * fin * t)
    const quantise = (v: number) => clamp(Math.round(v / lsb), 0, levels - 1) * lsb
    const ms = (t: number) => t * 1000
    const input: [number, number][] = Array.from({ length: 801 }, (_, i) => {
      const t = (SPAN * i) / 800
      return [ms(t), vin(t)]
    })
    const count = Math.floor(SPAN * fs + 1e-9)
    const instants = Array.from({ length: count + 1 }, (_, n) => n / fs)
    // sample and hold: each reading stays until the next sample
    const held: [number, number][] = instants.map((t) => [ms(t), quantise(vin(t))])
    held.push([ms(SPAN), held[held.length - 1][1]])
    const dots = instants.length <= 21 ? instants.map((t) => ({ x: ms(t), y: vin(t), color: trace.second })) : []
    const alias: [number, number][] = Array.from({ length: 201 }, (_, i) => {
      const t = (SPAN * i) / 200
      return [ms(t), OFFSET + AMPLITUDE * Math.sin(TAU * fAlias * t)]
    })
    return { input, held, dots, alias }
  }, [fin, fs, lsb, levels, fAlias])

  // with few bits, draw every level the ADC can report
  const rungs = bits <= 4 ? Array.from({ length: levels - 1 }, (_, k) => ({ y: (k + 1) * lsb, color: "var(--border)" })) : []

  return (
    <Lab
      title="샘플링과 양자화"
      hint="가는 선은 실제 아날로그 입력이고, 계단은 ADC가 읽은 값입니다. 비트 수를 줄이고 샘플링 속도를 낮춘 뒤, 입력 주파수를 샘플링 속도의 절반을 넘도록 올리세요."
      onReset={() => {
        setBits(INITIAL.bits)
        setFs(INITIAL.fs)
        setFin(INITIAL.fin)
      }}
    >
      <LabStage>
        <Plot
          height={260}
          x={{ min: 0, max: SPAN * 1000, label: "시간 (ms)" }}
          y={{ min: 0, max: VREF, label: "전압 (V)", ticks: [0, 1, 2, 3] }}
          series={[
            { points: model.input, label: "아날로그 입력", color: trace.voltage, width: 1.25 },
            { points: model.held, label: `ADC 판독값(${bits} 비트)`, color: trace.second, step: true },
            ...(aliasing ? [{ points: model.alias, label: "샘플점을 이으면 이렇게 보입니다(에일리어싱)", color: trace.third, dashed: true }] : []),
          ]}
          markers={model.dots}
          lines={rungs}
          ariaLabel="아날로그 입력 사인파와, ADC의 샘플 홀드·양자화 후 계단파"
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="분해능" value={bits} onChange={(v) => setBits(Math.round(v))} min={2} max={12} step={1} format={(v) => `${v} 비트`} />
        <SliderField label="샘플링 레이트" value={fs} onChange={setFs} min={500} max={20000} log unit="Hz" color={trace.second} />
        <SliderField label="입력 신호 주파수" value={fin} onChange={setFin} min={100} max={3000} log unit="Hz" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="단계 수" value={levels} sub={`2의 ${bits} 제곱`} />
        <Readout label="계단 한 칸(LSB)" value={lsbText} sub={<Tex>{String.raw`${VREF}\,\mathrm{V} / ${levels}`}</Tex>} />
        <Readout label="나이퀴스트 주파수" value={formatSI(nyquist, "Hz")} sub="샘플링 주파수의 절반" />
        <Readout label="주기당 샘플 수" value={`${sig(perCycle, 3)} 개`} />
      </LabReadouts>
      <LabNote tone={aliasing ? "bad" : perCycle < 5 ? "warn" : "neutral"}>
        {aliasing
          ? Math.abs(fAlias) < 1e-9
            ? `입력 ${formatSI(fin, "Hz")} 가 샘플링 주파수의 정수배이면: 매번 파형의 같은 위치에서 샘플링하므로 판독값이 일직선으로 이어져 직류처럼 보입니다. 이것이 에일리어싱이 가장 극단적으로 나타난 모습입니다.`
            : `입력 ${formatSI(fin, "Hz")} 가 나이퀴스트 주파수 이상이면 ${formatSI(nyquist, "Hz")}: 샘플점을 이으면 하나의 ${formatSI(Math.abs(fAlias), "Hz")} 신호처럼 보입니다(점선). 이것이 에일리어싱이며, 샘플링 후에는 진짜와 가짜를 구별할 수 없습니다.`
          : perCycle < 5
            ? `주기당 샘플이 ${sig(perCycle, 2)} 개뿐이라 주파수는 알아볼 수 있지만 파형은 이미 왜곡되었습니다. 실제 설계에서는 샘플링 주파수를 보통 신호 최고 주파수의 5–10배로 잡습니다.`
            : `주기당 샘플 ${sig(perCycle, 3)} 개, 계단 한 칸 ${lsbText}. 샘플링 주파수는 계단이 얼마나 좁은지, 비트 수는 계단이 얼마나 낮은지를 결정합니다.`}
      </LabNote>
    </Lab>
  )
}
