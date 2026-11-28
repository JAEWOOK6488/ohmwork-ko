import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Port, Readout, Schematic, SwitchField, Timing, Wire, trace, type Level } from "@/lab"

type Bit = 0 | 1

/** One column of the timing diagram. `edge` marks a slot that starts with a rising clock edge. */
interface Slot {
  clk: Bit
  d: Bit
  q: Bit
  edge?: boolean
}

/** What the learner did last: changed D, or clocked in a new / an unchanged value. */
type LastAction = "d" | "captured" | "same"

interface State {
  d: Bit
  q: Bit
  hist: Slot[]
  last: LastAction
}

/** Slots the diagram shows; older ones scroll off the left. */
const WINDOW = 20

// A short story to start from: D goes high, a clock edge copies it into Q, then D drops and Q keeps the 1.
const INITIAL: State = {
  d: 0,
  q: 1,
  last: "d",
  hist: [
    { clk: 0, d: 0, q: 0 },
    { clk: 0, d: 1, q: 0 },
    { clk: 1, d: 1, q: 1, edge: true },
    { clk: 0, d: 1, q: 1 },
    { clk: 0, d: 0, q: 1 },
  ],
}

type Action = { type: "d"; value: Bit } | { type: "pulse" } | { type: "reset" }

function reduce(s: State, action: Action): State {
  const push = (...slots: Slot[]) => [...s.hist, ...slots].slice(-WINDOW)
  switch (action.type) {
    case "d":
      if (action.value === s.d) return s
      return { ...s, d: action.value, last: "d", hist: push({ clk: 0, d: action.value, q: s.q }) }
    case "pulse":
      // the rising edge copies D into Q; nothing happens on the way back down
      return { ...s, q: s.d, last: s.d === s.q ? "same" : "captured", hist: push({ clk: 1, d: s.d, q: s.d, edge: true }, { clk: 0, d: s.d, q: s.d }) }
    case "reset":
      return INITIAL
  }
}

const hot = (on: boolean) => (on ? { color: trace.voltage, width: 2.25 } : {})

/**
 * An edge-triggered D flip-flop driven by hand: change D whenever you like,
 * Q only follows when a clock pulse arrives. Every action adds to the timing
 * diagram, so the "Q copies D on the rising edge" rule can be read off it.
 */
export function DFlipFlopLab() {
  const [s, dispatch] = React.useReducer(reduce, INITIAL)
  const { d, q, hist } = s
  // the part of the window not reached yet just continues the present levels (drawn faded)
  const row = (pick: (slot: Slot) => Bit, rest: Bit): Level[] => Array.from({ length: WINDOW }, (_, i) => (i < hist.length ? pick(hist[i]) : rest))
  const edges = hist.flatMap((slot, i) => (slot.edge ? [{ at: i }] : []))
  return (
    <Lab title="D 플립플롭" hint="D를 아무렇게나 바꾼 뒤 클록 펄스를 주세요. Q는 클록 상승 엣지(세로 점선) 순간에만 D를 그대로 복사하고, 나머지 시간에는 D를 무시합니다." onReset={() => dispatch({ type: "reset" })}>
      <LabStage>
        <div className="flex flex-col gap-4">
          {/* box x 100…180, y 26…96; D pin at y = 46, CLK pin at y = 76, Q pin at y = 46 */}
          <Schematic width={280} height={106} label={`D 플립플롭: D = ${d}，Q = ${q}`}>
            <Label x={140} y={16} muted>
              D 플립플롭 (74HC74의 절반)
            </Label>
            <Wire points={[[40, 46], [100, 46]]} {...hot(d === 1)} />
            <Wire points={[[40, 76], [100, 76]]} />
            <Wire points={[[180, 46], [240, 46]]} {...hot(q === 1)} />
            <rect x={100} y={26} width={80} height={70} rx={3} fill="var(--background)" />
            {/* the small triangle marks an edge-triggered clock input */}
            <path d="M100 70L110 76L100 82" />
            <Label x={108} y={50.5} anchor="start">
              D
            </Label>
            <Label x={115} y={80.5} anchor="start">
              CLK
            </Label>
            <Label x={172} y={50.5} anchor="end">
              Q
            </Label>
            <Port x={40} y={46} side="top" label={`D = ${d}`} color={d ? trace.voltage : undefined} />
            <Port x={40} y={76} side="bottom" label="CLK" />
            <Port x={240} y={46} side="top" label={`Q = ${q}`} color={q ? trace.voltage : undefined} />
          </Schematic>
          <Timing
            minSlot={10}
            cursor={hist.length}
            marks={edges}
            signals={[
              { label: "CLK", values: row((slot) => slot.clk, 0), color: trace.ref },
              { label: "D", values: row((slot) => slot.d, d), color: trace.second },
              { label: "Q", values: row((slot) => slot.q, q) },
            ]}
            ariaLabel="타이밍도: 클록 CLK, 입력 D, 출력 Q의 이력"
          />
        </div>
      </LabStage>
      <LabControls>
        <SwitchField label="입력 D" checked={d === 1} onChange={(v) => dispatch({ type: "d", value: v ? 1 : 0 })} hint={d ? "고레벨(1)" : "저레벨(0)"} />
        <ControlField label="클록 CLK">
          <Button onClick={() => dispatch({ type: "pulse" })}>클록 펄스를 주기</Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="입력 D" value={d} color={trace.second} />
        <Readout label="출력 Q" value={q} color={trace.voltage} />
        <Readout label="Q와 D" value={d === q ? "일치" : "불일치"} sub={d === q ? undefined : "다음 클록 엣지를 기다림"} />
      </LabReadouts>
      <LabNote tone={s.last === "captured" ? "good" : "neutral"}>
        {s.last === "captured"
          ? `클록 상승 엣지가 왔습니다: 플립플롭이 이 순간의 D(${d})를 Q로 옮겨 놓고 계속 기억합니다.`
          : s.last === "same"
            ? `클록 상승 엣지가 왔지만 D는 여전히 ${d}, Q가 복사한 값도 같아서 변화가 보이지 않습니다. D를 먼저 바꾼 뒤 클록을 주세요.`
            : d === q
              ? `D가 다시 ${d}이 되어 Q와 같아졌습니다. 중간에 있었던 변화는 클록 엣지와 겹치지 않아서, Q는 그런 변화가 있었는지 전혀 알지 못합니다.`
              : `D가 ${d}이 되었지만, 클록 엣지는 아직 오지 않아 Q는 여전히 ${q}을 기억하고 있습니다. 클록 펄스를 한번 줘 보세요.`}
      </LabNote>
    </Lab>
  )
}
