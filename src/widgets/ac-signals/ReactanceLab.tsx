import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

/** A plain resistor to compare against: its line is flat. */
const R_REF = 1000
const Y_MIN = 0.1
const Y_MAX = 1e7

const ohms = (v: number) => formatSI(v, "Ω")

/** A large multiple in words a reader can take in: "250 倍", "1.9 万倍", "25 亿倍". */
function many(x: number): string {
  return x >= 1e8 ? `${sig(x / 1e8, 2)} 억 배` : x >= 1e4 ? `${sig(x / 1e4, 2)} 만 배` : `${sig(x, 2)} 배`
}

/** Reactance of one capacitor and one inductor across frequency, on log-log axes, next to a resistor that doesn't care. */
export function ReactanceLab() {
  const [freq, setFreq] = React.useState(1000)
  const [cap, setCap] = React.useState(100e-9)
  const [ind, setInd] = React.useState(10e-3)

  const xc = (f: number) => 1 / (TAU * f * cap)
  const xl = (f: number) => TAU * f * ind
  const xcNow = xc(freq)
  const xlNow = xl(freq)
  const ratio = xcNow / xlNow

  const hz = formatSI(freq, "Hz")
  let note: string
  if (ratio >= 100) note = `${hz} 이 두 소자를 저주파로 계산하면: 용량 리액턴스 ${ohms(xcNow)}, 유도 리액턴스 ${ohms(xlNow)} 의 ${many(ratio)}. 이 주파수의 신호는 인덕터를 쉽게 통과하고 커패시터는 잘 통과하지 못합니다.`
  else if (ratio <= 0.01) note = `${hz} 이 두 소자를 고주파로 계산하면: 유도 리액턴스 ${ohms(xlNow)}, 용량 리액턴스 ${ohms(xcNow)} 의 ${many(1 / ratio)}. 이 주파수의 신호는 커패시터를 쉽게 통과하고 인덕터는 잘 통과하지 못합니다.`
  else note = `${hz} 그 주파수에서는 두 리액턴스 차이가 100배 미만입니다(용량 리액턴스 ${ohms(xcNow)}, 유도 리액턴스 ${ohms(xlNow)}).두 선이 교차하는 주파수가 4강에서 다룰 공진 주파수입니다.`

  return (
    <Lab
      title="용량 리액턴스와 유도 리액턴스는 주파수에 따라 어떻게 변할까"
      hint="주파수를 드래그하면 점이 두 선을 따라 움직입니다. 커패시터와 인덕터 값을 바꾸면 선 전체가 위아래로 평행 이동합니다. 두 축 모두 로그 눈금입니다."
      onReset={() => {
        setFreq(1000)
        setCap(100e-9)
        setInd(10e-3)
      }}
    >
      <LabStage>
        <Plot
          height={270}
          x={{ min: 10, max: 1e6, log: true, label: "주파수 (Hz)" }}
          y={{ min: Y_MIN, max: Y_MAX, log: true, label: "리액턴스 (Ω)" }}
          series={[
            { fn: xc, label: "용량 리액턴스 Xc", color: trace.second },
            { fn: xl, label: "유도 리액턴스 XL", color: trace.third },
            { fn: () => R_REF, label: "1 kΩ 저항(비교용)", color: trace.ref, dashed: true, width: 1.5 },
          ]}
          lines={[{ x: freq, label: formatSI(freq, "Hz") }]}
          markers={[
            { x: freq, y: clamp(xcNow, Y_MIN, Y_MAX), color: trace.second },
            { x: freq, y: clamp(xlNow, Y_MIN, Y_MAX), color: trace.third },
          ]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="주파수 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
        <SliderField label="커패시터 C" value={cap} onChange={setCap} min={1e-9} max={10e-6} log snap="E12" unit="F" color={trace.second} />
        <SliderField label="인덕터 L" value={ind} onChange={setInd} min={100e-6} max={100e-3} log snap="E12" unit="H" color={trace.third} />
      </LabControls>
      <LabReadouts>
        <Readout label="용량 리액턴스 Xc" value={ohms(xcNow)} sub={<Tex>{String.raw`1/(2\pi fC)`}</Tex>} color={trace.second} />
        <Readout label="유도 리액턴스 XL" value={ohms(xlNow)} sub={<Tex>{String.raw`2\pi fL`}</Tex>} color={trace.third} />
        <Readout label="비교: 저항" value={ohms(R_REF)} sub="주파수와 무관" color={trace.ref} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
