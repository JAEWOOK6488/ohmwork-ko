import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Tex, fixed, percent, trace } from "@/lab"
import { gaussianNoise, stdDev } from "./noise"

/** Samples drawn on screen. */
const SHOWN = 200
/** Longest averaging window (2^6). */
const MAX_N = 64
/** The true temperature jumps at this sample, to show what averaging costs. */
const STEP_AT = 70
const T_BEFORE = 25
const T_AFTER = 27

// One fixed noise record (standard deviation ≈ 1). The first MAX_N samples are
// history from before the plot starts, so every averaging window is full.
const NOISE = gaussianNoise(2024, 4096)
const NOISE_STD = stdDev(NOISE)

/** Standard deviation of the N-sample moving average of the record, measured for N = 1, 2, 4 … 64. */
const AVERAGED_STD = [0, 1, 2, 3, 4, 5, 6].map((k) => {
  const n = 2 ** k
  const out: number[] = []
  let sum = 0
  for (let i = 0; i < NOISE.length; i++) {
    sum += NOISE[i]
    if (i >= n) sum -= NOISE[i - n]
    if (i >= n - 1) out.push(sum / n)
  }
  return stdDev(out)
})

const truth = (i: number) => (i < STEP_AT ? T_BEFORE : T_AFTER)

/**
 * Noisy readings and their moving average: more samples per average means
 * less jitter (≈ 1/√N), and a slower answer when the real value changes.
 */
export function AveragingLab() {
  const [sigma, setSigma] = React.useState(0.4)
  const [k, setK] = React.useState(4)
  const n = 2 ** k

  const { rawPts, avgPts } = React.useMemo(() => {
    // reading number i (i may be negative: readings taken before the plot starts)
    const reading = (i: number) => truth(i) + sigma * NOISE[i + MAX_N]
    const rawPts: [number, number][] = []
    const avgPts: [number, number][] = []
    for (let i = 0; i < SHOWN; i++) {
      let sum = 0
      for (let j = i - n + 1; j <= i; j++) sum += reading(j)
      rawPts.push([i, reading(i)])
      avgPts.push([i, sum / n])
    }
    return { rawPts, avgPts }
  }, [sigma, n])

  const rawJitter = sigma * NOISE_STD
  const avgJitter = sigma * AVERAGED_STD[k]
  const ratio = AVERAGED_STD[k] / NOISE_STD
  const theory = 1 / Math.sqrt(n)

  const note =
    sigma === 0
      ? "노이즈를 0으로 설정: 이 경우 평균은 아무런 이점이 없고, '반응 속도 저하'라는 대가만 남습니다."
      : n === 1
        ? "평균을 내지 않음: 매번의 측정값에 노이즈가 모두 섞여 있지만, 실제 온도가 변하면 측정값이 곧바로 따라갑니다."
        : (
          <>
            {n} 회 평균하면 흔들림이 원래의 {percent(ratio)}(이론값 <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>)입니다. 대가는 반응이 느려진다는 점입니다. 예: {STEP_AT} 번째 샘플링 때 온도가 갑자기 2 °C 올랐다면, 평균값이 완전히 따라잡기까지 {n} 번 더 샘플링해야 완전히 따라잡습니다.
          </>
        )

  return (
    <Lab
      title="여러 번 샘플링해 평균 내기"
      hint="가는 선은 매번의 원시 측정값, 굵은 선은 최근 N회 평균입니다. N을 키우면 흔들림이 줄고, 온도 급변을 따라잡는 데 걸리는 시간이 늘어나는 것을 확인해 보세요."
      onReset={() => {
        setSigma(0.4)
        setK(4)
      }}
    >
      <LabStage>
        <Plot
          height={240}
          x={{ min: 0, max: SHOWN, label: "샘플링 횟수 (회)" }}
          y={{ min: 22, max: 30, label: "판독값 (°C)" }}
          series={[
            { points: rawPts, label: "원시 판독값", color: trace.second, width: 1 },
            { points: avgPts, label: `최근 ${n} 회 평균`, color: trace.voltage, width: 2.5 },
            {
              points: [
                [0, T_BEFORE],
                [STEP_AT, T_AFTER],
                [SHOWN, T_AFTER],
              ],
              step: true,
              label: "실제 온도",
              color: trace.ref,
              dashed: true,
            },
          ]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="노이즈 크기(표준편차)" value={sigma} onChange={setSigma} min={0} max={1} step={0.05} format={(v) => `${fixed(v, 2)} °C`} color={trace.second} />
        <SliderField label="평균 횟수 N" value={k} onChange={setK} min={0} max={6} step={1} format={(v) => `${2 ** v} 차까지 유지`} color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="원시 판독값의 흔들림" value={`±${fixed(rawJitter, 2)} °C`} color={trace.second} />
        <Readout label="평균 후의 흔들림" value={`±${fixed(avgJitter, 2)} °C`} color={trace.voltage} />
        <Readout label="원래 값의 " value={percent(ratio)} sub={
            <>
              이론상 <Tex>{String.raw`1/\sqrt{${n}} = ${percent(theory).replace("%", String.raw`\%`)}`}</Tex>
            </>
          } />
        <Readout label="변화를 따라잡는 데 필요한 " value={`${n} 회 샘플링`} />
      </LabReadouts>
      <LabNote tone={n >= 32 && sigma > 0 ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
