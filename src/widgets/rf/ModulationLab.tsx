import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, fixed, formatSI, percent, trace } from "@/lab"

type Mode = "am" | "fm" | "ask" | "fsk" | "bpsk"

/*
 * Everything is slowed down so the carrier's cycles are visible: an 8 ms
 * window, a 3 kHz carrier, and either a 250 Hz sine or 8 bits at 1 kbit/s as
 * the baseband. Real carriers run thousands of times faster than the data.
 */
const WINDOW = 8 // ms
const CARRIER = 3 // kHz
const TONE = 0.25 // kHz, the analogue baseband
const BIT_RATE = 1 // kbit/s
const SAMPLES = 1600
const INITIAL_BITS = [1, 0, 1, 1, 0, 0, 1, 0]
const TIME_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const MODES: { value: Mode; label: string }[] = [
  { value: "am", label: "AM" },
  { value: "fm", label: "FM" },
  { value: "ask", label: "ASK" },
  { value: "fsk", label: "FSK" },
  { value: "bpsk", label: "BPSK" },
]

const INITIAL = { amDepth: 0.6, fmDev: 1.5, askDepth: 1, fskDev: 1, pskShift: 180 }

/** One baseband, five ways to put it on a carrier: the top plot is the message, the bottom plot is what goes to the antenna. */
export function ModulationLab() {
  const [mode, setMode] = React.useState<Mode>("am")
  const [bits, setBits] = React.useState(INITIAL_BITS)
  const [p, setP] = React.useState(INITIAL)
  const digital = mode === "ask" || mode === "fsk" || mode === "bpsk"
  const set = (key: keyof typeof INITIAL) => (v: number) => setP((old) => ({ ...old, [key]: v }))

  const { wave, envelope } = React.useMemo(() => {
    const wave: [number, number][] = []
    const envelope: [number, number][] = []
    const dt = WINDOW / SAMPLES
    let phase = 0 // FSK keeps its phase continuous across bit edges
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i * dt
      const bit = bits[Math.min(bits.length - 1, Math.floor(t * BIT_RATE))]
      const tone = Math.sin(TAU * TONE * t)
      let y = 0
      if (mode === "am") {
        const a = 1 + p.amDepth * tone
        y = a * Math.cos(TAU * CARRIER * t)
        envelope.push([t, Math.abs(a)])
      } else if (mode === "fm") {
        // phase = ∫ 2π (fc + Δf·sin(2π fm τ)) dτ
        y = Math.cos(TAU * CARRIER * t + (p.fmDev / TONE) * (1 - Math.cos(TAU * TONE * t)))
      } else if (mode === "ask") {
        y = (bit ? 1 : 1 - p.askDepth) * Math.cos(TAU * CARRIER * t)
      } else if (mode === "fsk") {
        y = Math.cos(phase)
        phase += TAU * (CARRIER + (bit ? p.fskDev : -p.fskDev)) * dt
      } else {
        y = Math.cos(TAU * CARRIER * t + (bit ? 0 : (p.pskShift * Math.PI) / 180))
      }
      wave.push([t, y])
    }
    return { wave, envelope }
  }, [mode, bits, p])

  const bitSteps = React.useMemo(() => [...bits.map((b, i) => [i, b] as [number, number]), [bits.length, bits[bits.length - 1]] as [number, number]], [bits])

  let slider: React.ReactNode
  let readouts: { label: string; value: string; sub?: string }[]
  let note: { tone: "neutral" | "good" | "warn" | "bad"; text: string }
  if (mode === "am") {
    slider = <SliderField label="변조 깊이" value={p.amDepth} onChange={set("amDepth")} min={0} max={1.5} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "변조 깊이", value: percent(p.amDepth) },
      { label: "점유 대역폭", value: formatSI(2 * TONE * 1000, "Hz"), sub: "2 × 기저대역 주파수" },
    ]
    note =
      p.amDepth === 0
        ? { tone: "warn", text: "변조 깊이 0: 반송파의 진폭이 전혀 변하지 않아, 어떤 정보도 실리지 않습니다." }
        : p.amDepth > 1
          ? { tone: "bad", text: "과변조: 깊이가 100%를 넘으면 포락선이 0에 닿은 뒤 뒤집혀 올라가, 수신기가 검출하는 신호는 원래의 사인파가 아니게 되고 소리가 왜곡됩니다." }
          : { tone: "neutral", text: "진폭 변조(AM): 반송파의 진폭이 기저대역 신호에 따라 변하며, 점선으로 그린 포락선이 원래 신호입니다. 수신기는 다이오드 하나로 포락선을 검출해 복원할 수 있지만, 진폭에 섞인 간섭도 그대로 함께 들어옵니다." }
  } else if (mode === "fm") {
    slider = <SliderField label="주파수 편이 Δf" value={p.fmDev} onChange={set("fmDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "순간 주파수", value: `${fixed(CARRIER - p.fmDev, 2)}–${fixed(CARRIER + p.fmDev, 2)} kHz` },
      { label: "변조 지수 β", value: fixed(p.fmDev / TONE, 1), sub: "Δf ÷ 기저대역 주파수" },
      { label: "점유 대역폭", value: formatSI(2 * (p.fmDev + TONE) * 1000, "Hz"), sub: "2 × (Δf + 기저대역 주파수)" },
    ]
    note =
      p.fmDev === 0
        ? { tone: "warn", text: "주파수 편이 0: 순수한 반송파만 남아, 어떤 정보도 실리지 않습니다." }
        : { tone: "neutral", text: "주파수 변조(FM): 진폭은 항상 일정하고, 기저대역 신호가 높은 곳에서는 파형이 촘촘해지고 낮은 곳에서는 성기게 됩니다. 진폭상의 간섭은 바로 잘라낼 수 있어 AM보다 잡음에 강합니다. 대신 주파수 편이가 클수록 점유 대역폭이 넓어집니다." }
  } else if (mode === "ask") {
    slider = <SliderField label="변조 깊이" value={p.askDepth} onChange={set("askDepth")} min={0} max={1} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "0을 보낼 때의 진폭", value: percent(1 - p.askDepth) },
      { label: "심볼당", value: "1 비트" },
      { label: "점유 대역폭", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "약 2 × 비트율" },
    ]
    note =
      p.askDepth === 0
        ? { tone: "bad", text: "변조 깊이 0: 0을 보내나 1을 보내나 파형이 똑같아서 수신기가 구분할 수 없다." }
        : p.askDepth === 1
          ? { tone: "neutral", text: "깊이 100%의 ASK가 바로 OOK다: 1을 보낼 때는 반송파가 있고, 0을 보낼 때는 아예 보내지 않는다. 433 MHz 리모컨은 거의 다 이 방식을 쓴다. 회로가 가장 간단하고, 0을 보낼 때는 전력도 소모하지 않는다." }
          : { tone: "neutral", text: `ASK: 0을 보낼 때 진폭은 ${percent(1 - p.askDepth)}. 두 진폭의 차이가 작을수록 노이즈에 쉽게 섞인다.` }
  } else if (mode === "fsk") {
    const h = (2 * p.fskDev) / BIT_RATE
    slider = <SliderField label="주파수 편이 Δf" value={p.fskDev} onChange={set("fskDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "0 / 1을 보낼 때의 주파수", value: `${fixed(CARRIER - p.fskDev, 2)} / ${fixed(CARRIER + p.fskDev, 2)} kHz` },
      { label: "변조 지수 h", value: fixed(h, 1), sub: "2Δf ÷ 비트율" },
      { label: "점유 대역폭", value: formatSI(2 * (p.fskDev + BIT_RATE) * 1000, "Hz"), sub: "약 2 × (Δf + 비트율)" },
    ]
    note =
      p.fskDev === 0
        ? { tone: "bad", text: "주파수 편이 0: 두 주파수가 겹쳐서 0과 1을 보내도 차이가 없다." }
        : h <= 0.7
          ? { tone: "neutral", text: `변조 지수 h = ${fixed(h, 1)}: 두 주파수가 조금만 차이 나서 눈으로는 거의 구분되지 않지만 수신기는 구분할 수 있고, 점유 대역폭도 작다. 블루투스의 GFSK는 h ≈ 0.5를 쓴다.` }
          : { tone: "neutral", text: "FSK: 1은 높은 주파수, 0은 낮은 주파수로 보내고 진폭은 그대로다. 주파수 편이가 클수록 구분하기 쉽지만 점유 대역폭도 넓어진다." }
  } else {
    slider = <SliderField label="0과 1의 위상차" value={p.pskShift} onChange={set("pskShift")} min={0} max={180} step={5} unit="°" color={trace.voltage} />
    readouts = [
      { label: "위상차", value: `${fixed(p.pskShift, 0)}°` },
      { label: "심볼당", value: "1 비트" },
      { label: "점유 대역폭", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "약 2 × 비트율" },
    ]
    note =
      p.pskShift === 0
        ? { tone: "bad", text: "위상차 0: 0과 1의 파형이 똑같아서 수신기가 구분할 수 없다." }
        : p.pskShift === 180
          ? { tone: "good", text: "BPSK: 0을 보낼 때 반송파를 뒤집는다(위상차 180°). 두 파형이 정확히 반대라서 두 심볼이 가장 멀리 떨어지며, 그래서 노이즈에 가장 강하다. 비트 경계에서 파형이 갑자기 뒤집히는지 보라." }
          : { tone: "warn", text: `위상차가 겨우 ${fixed(p.pskShift, 0)}°: 두 파형이 비슷해서 같은 노이즈에서는 180° BPSK보다 판정 오류가 나기 쉽다.` }
  }

  return (
    <Lab
      title="변조 실험대"
      hint="변조 방식을 바꾸고 깊이나 주파수 편이를 드래그해 보라: 위 그림은 전송할 정보, 아래 그림은 안테나로 보내는 파형이다."
      onReset={() => {
        setMode("am")
        setBits(INITIAL_BITS)
        setP(INITIAL)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          {digital && (
            <div className="pl-11 pr-3.5">
              <p className="mb-1 text-caption text-muted-foreground">보낼 8개 비트 (클릭하면 반전)</p>
              <div className="grid grid-cols-8 gap-1">
                {bits.map((b, i) => (
                  <Button
                    key={i}
                    size="sm"
                    aria-label={`제 ${i + 1} 비트, 현재 ${b}, 클릭하여 뒤집기`}
                    aria-pressed={b === 1}
                    className={b ? "tabular w-full border-foreground px-0" : "tabular w-full px-0 text-muted-foreground"}
                    onClick={() => setBits((old) => old.map((v, k) => (k === i ? 1 - v : v)))}
                  >
                    {b}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <Plot
            height={digital ? 136 : 150}
            x={{ min: 0, max: WINDOW, label: "시간 (ms)", ticks: TIME_TICKS }}
            y={digital ? { min: -0.3, max: 1.3, ticks: [0, 1] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[digital ? { points: bitSteps, step: true, label: "기저대역: 비트열", color: trace.second } : { fn: (t) => Math.sin(TAU * TONE * t), label: "기저대역: 250 Hz 사인파", color: trace.second }]}
            ariaLabel="기저대역 신호의 시간 파형"
          />
          <Plot
            height={190}
            x={{ min: 0, max: WINDOW, label: "시간 (ms)", ticks: TIME_TICKS }}
            y={mode === "am" ? { min: -2.6, max: 2.6, ticks: [-2, -1, 0, 1, 2] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[
              { points: wave, label: "변조된 파형", color: trace.voltage, width: 1.5 },
              ...(mode === "am"
                ? [
                    { points: envelope, label: "포락선", color: trace.ref, dashed: true, width: 1.5 },
                    { points: envelope.map(([t, a]) => [t, -a] as [number, number]), color: trace.ref, dashed: true, width: 1.5 },
                  ]
                : []),
            ]}
            ariaLabel="변조된 파형의 시간 변화"
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="변조 방식">
          <Segmented size="sm" value={mode} onValueChange={setMode} options={MODES} aria-label="변조 방식" />
        </ControlField>
        {slider}
      </LabControls>
      <LabReadouts>
        <Readout label="반송파" value={formatSI(CARRIER * 1000, "Hz")} sub="잘 보이도록 많이 느리게 했다" />
        {readouts.map((r) => (
          <Readout key={r.label} label={r.label} value={r.value} sub={r.sub} />
        ))}
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
