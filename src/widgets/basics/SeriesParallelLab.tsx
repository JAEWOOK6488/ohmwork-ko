import * as React from "react"
import { Battery, ControlField, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, Segmented, SliderField, SwitchField, Tex, Wire, formatSI, parallel, percent, tex, trace } from "@/lab"

type Mode = "series" | "parallel"

/** Battery voltage. 6 V with 1 kΩ, 2 kΩ and 3 kΩ gives the round numbers the lesson works through. */
const V = 6
/** Current that reads as "fast" on the wires: 6 mA, the largest branch current at the starting values. */
const SCALE = 0.006
const NAMES = ["R1", "R2", "R3"]

/**
 * Two or three resistors on a 6 V battery, wired in series or in parallel.
 * Series: I = V / ΣR, each drop is I·R. Parallel: each branch carries V / R, the total is their sum.
 */
export function SeriesParallelLab() {
  const [mode, setMode] = React.useState<Mode>("series")
  const [three, setThree] = React.useState(true)
  const [r1, setR1] = React.useState(1000)
  const [r2, setR2] = React.useState(2000)
  const [r3, setR3] = React.useState(3000)

  const series = mode === "series"
  const rs = three ? [r1, r2, r3] : [r1, r2]
  const req = series ? rs.reduce((sum, r) => sum + r, 0) : parallel(...rs)
  const total = V / req
  const parts = rs.map((r, k) => ({ name: NAMES[k], r, v: series ? total * r : V, i: series ? total : V / r }))
  const [p1, p2, p3] = parts
  const i3 = p3 ? p3.i : 0

  const biggest = parts.reduce((a, b) => (b.r > a.r ? b : a))
  const smallest = parts.reduce((a, b) => (b.r < a.r ? b : a))
  const allEqual = biggest.r === smallest.r
  const count = three ? "세 " : "두"
  const sum = <Tex>{`${parts.map((p) => tex.si(p.r, "Ω")).join(" + ")} = ${tex.si(req, "Ω")}`}</Tex>

  let note: React.ReactNode
  if (series) {
    note = allEqual ? (
      <>
        직렬: 같은 {formatSI(total, "A")} 의 전류가 차례로 각 저항을 통과한다.{count}개 저항 값이 같아 6 V가 똑같이 나뉘고, 각 {formatSI(p1.v, "V")}. 등가 저항 {sum}。
      </>
    ) : (
      <>
        직렬: 같은 {formatSI(total, "A")} 의 전류가 차례로 각 저항을 통과한다.{biggest.name} 이 가장 크고, 걸리는 전압이 가장 많다({formatSI(biggest.v, "V")}). 등가 저항 {sum}。
      </>
    )
  } else {
    note = allEqual
      ? `병렬: 각 저항 양단 전압은 모두 6 V이다.${count}개의 같은 저항을 병렬로 연결하면 전류가 나뉘고, 등가 저항 ${formatSI(req, "Ω")} 정확히 단일 저항의${three ? "3분의 1" : "절반"}。`
      : `병렬: 각 저항 양단 전압은 모두 6 V이다.${smallest.name} 이 가장 작고, 흐르는 전류가 가장 크다(${formatSI(smallest.i, "A")}). 등가 저항 ${formatSI(req, "Ω")}, 가장 작은 ${smallest.name}（${formatSI(smallest.r, "Ω")})보다도 작다.`
  }

  return (
    <Lab
      title="직렬 및 병렬 실험대"
      hint="접속 방식을 바꾼 뒤 저항값을 드래그하세요. 파란 점이 빠를수록 전류가 크고, 주황색 숫자는 각 저항 양단의 전압입니다."
      onReset={() => {
        setMode("series")
        setThree(true)
        setR1(1000)
        setR2(2000)
        setR3(3000)
      }}
    >
      <LabStage>
        {/* the schematic is 340 wide, so the bars only sit beside it at full lesson width */}
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {series ? (
            /*
             * One loop. Battery (30, 110): + at (30, 80), − at (30, 140). Top wire y = 50, return wire y = 170, right side x = 320.
             * R1 (100, 50): 70…130. R2 (190, 50): 160…220. R3 (280, 50): 250…310. Name and value above, voltage and current below.
             */
            <Schematic width={340} height={190} label={`${count}저항을 직렬로 연결한 뒤 6 V 배터리에 접속`}>
              <Wire points={[[30, 80], [30, 50], [70, 50]]} current={total} scale={SCALE} />
              <Wire points={[[130, 50], [160, 50]]} current={total} scale={SCALE} />
              {three ? (
                <>
                  <Wire points={[[220, 50], [250, 50]]} current={total} scale={SCALE} />
                  <Wire points={[[310, 50], [320, 50], [320, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
                </>
              ) : (
                <Wire points={[[220, 50], [320, 50], [320, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
              )}
              <Battery x={30} y={110} rot={90} value="6 V" />
              {parts.map((p, k) => (
                <React.Fragment key={p.name}>
                  <Resistor x={100 + k * 90} y={50} label={p.name} value={formatSI(p.r, "Ω")} />
                  <Label x={100 + k * 90} y={75} color={trace.voltage}>
                    {formatSI(p.v, "V")}
                  </Label>
                  <Label x={100 + k * 90} y={90} color={trace.current}>
                    {formatSI(p.i, "A")}
                  </Label>
                </React.Fragment>
              ))}
              <Label x={175} y={157} color={trace.current}>
                회로 전류 I = {formatSI(total, "A")}
              </Label>
            </Schematic>
          ) : (
            /*
             * Rails at y = 50 and y = 170. Battery (30, 110): + at (30, 80), − at (30, 140).
             * Branches at x = 100, 180, 260: resistor (x, 110) with terminals (x, 80) and (x, 140).
             * Four lines of text right of each branch (x + 14 … x + 66), clear of the next branch at x + 73.
             */
            <Schematic width={340} height={190} label={`${count}저항을 병렬로 연결한 뒤 6 V 배터리에 접속`}>
              <Label x={65} y={38} color={trace.current}>
                I = {formatSI(total, "A")}
              </Label>
              <Wire points={[[30, 80], [30, 50], [100, 50]]} current={total} scale={SCALE} />
              <Wire points={[[100, 50], [100, 80]]} current={p1.i} scale={SCALE} />
              <Wire points={[[100, 140], [100, 170]]} current={p1.i} scale={SCALE} />
              {three ? (
                <>
                  <Wire points={[[100, 50], [180, 50]]} current={p2.i + i3} scale={SCALE} />
                  <Wire points={[[180, 50], [180, 80]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 140], [180, 170]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 50], [260, 50], [260, 80]]} current={i3} scale={SCALE} />
                  <Wire points={[[260, 140], [260, 170], [180, 170]]} current={i3} scale={SCALE} />
                  <Wire points={[[180, 170], [100, 170]]} current={p2.i + i3} scale={SCALE} />
                  <Junction x={180} y={50} />
                  <Junction x={180} y={170} />
                </>
              ) : (
                <>
                  <Wire points={[[100, 50], [180, 50], [180, 80]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 140], [180, 170], [100, 170]]} current={p2.i} scale={SCALE} />
                </>
              )}
              <Wire points={[[100, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
              <Junction x={100} y={50} />
              <Junction x={100} y={170} />
              <Battery x={30} y={110} rot={90} value="6 V" />
              {parts.map((p, k) => (
                <React.Fragment key={p.name}>
                  <Resistor x={100 + k * 80} y={110} rot={90} />
                  <Label x={114 + k * 80} y={92} anchor="start">
                    {p.name}
                  </Label>
                  <Label x={114 + k * 80} y={107} anchor="start" muted>
                    {formatSI(p.r, "Ω")}
                  </Label>
                  <Label x={114 + k * 80} y={122} anchor="start" color={trace.voltage}>
                    {formatSI(p.v, "V")}
                  </Label>
                  <Label x={114 + k * 80} y={137} anchor="start" color={trace.current}>
                    {formatSI(p.i, "A")}
                  </Label>
                </React.Fragment>
              ))}
            </Schematic>
          )}
          {/* how the shared quantity is split: voltage in series, current in parallel */}
          <div className="min-w-0">
            <p className="text-small font-medium">{series ? "전원의 6 V는 어떻게 나뉠까" : `총 전류 ${formatSI(total, "A")} 어떻게 나뉠까`}</p>
            <p className="text-caption text-muted-foreground">{series ? "저항값이 클수록 더 많은 전압을 나눠 받습니다." : "저항값이 작을수록 더 많은 전류를 나눠 받습니다."}</p>
            <ul className="mt-3 grid gap-2.5">
              {parts.map((p) => {
                const share = series ? p.v / V : p.i / total
                return (
                  <li key={p.name} className="grid grid-cols-[1.75rem_minmax(0,1fr)_7rem] items-center gap-2 text-small">
                    <span className="font-medium">{p.name}</span>
                    <span aria-hidden className="h-2 overflow-hidden rounded-full bg-input">
                      <span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: series ? trace.voltage : trace.current }} />
                    </span>
                    <span className="tabular text-right text-muted-foreground">
                      {series ? formatSI(p.v, "V") : formatSI(p.i, "A")} · {percent(share)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="접속 방식">
          <Segmented
            aria-label="접속 방식"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "series", label: "직렬" },
              { value: "parallel", label: "병렬" },
            ]}
          />
        </ControlField>
        <SwitchField label="세 번째 저항 R3 연결" checked={three} onChange={setThree} />
        <SliderField label="저항 R1" value={r1} onChange={setR1} min={100} max={10000} log snap="E24" unit="Ω" />
        <SliderField label="저항 R2" value={r2} onChange={setR2} min={100} max={10000} log snap="E24" unit="Ω" />
        <SliderField label="저항 R3" value={r3} onChange={setR3} min={100} max={10000} log snap="E24" unit="Ω" disabled={!three} />
      </LabControls>
      <LabReadouts>
        <Readout label="전원 전압" value={formatSI(V, "V")} color={trace.voltage} />
        <Readout label={series ? "등가 저항 = 각 저항의 합" : "등가 저항 = 역수의 합의 역수"} value={formatSI(req, "Ω")} />
        <Readout label="총 전류 = 전압 ÷ 등가 저항" value={formatSI(total, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
