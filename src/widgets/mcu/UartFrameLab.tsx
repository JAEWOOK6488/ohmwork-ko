import * as React from "react"
import {
  Button,
  ControlField,
  Input,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Readout,
  Segmented,
  SliderField,
  Timing,
  fixed,
  formatSI,
  sig,
  trace,
  useFrame,
  type Level,
  type TimingMark,
  type TimingSpan,
} from "@/lab"
import { bin, hex } from "./shared"

type Parity = "none" | "even" | "odd"

/** Idle slots drawn before and after the frame. */
const IDLE = 2
/** Animation speed of the "send" cursor, bits per second. */
const SPEED = 3
const DEFAULT_CHAR = "A"

/** "A" → 'A', a space is named so it can be seen. */
function charName(code: number): string {
  return code === 0x20 ? "스페이스" : `'${String.fromCharCode(code)}'`
}

/**
 * One UART frame on the wire: idle high, start bit, eight data bits (LSB
 * first), optional parity, stop bit. The receiver runs its own clock from the
 * start edge; a baud-rate mismatch moves its sample points a little more with
 * every bit, until late bits are read from the neighbouring slot.
 */
export function UartFrameLab() {
  const [text, setText] = React.useState(DEFAULT_CHAR)
  const [baud, setBaud] = React.useState<"9600" | "115200">("9600")
  const [parity, setParity] = React.useState<Parity>("none")
  const [drift, setDrift] = React.useState(2)
  /** Cursor position in slots while a frame is being "sent"; null shows the whole frame. */
  const [pos, setPos] = React.useState<number | null>(null)

  // only printable ASCII goes on the wire; anything else falls back to "A"
  const typed = text.length === 1 ? text.charCodeAt(0) : -1
  const valid = typed >= 0x20 && typed <= 0x7e
  const byte = valid ? typed : DEFAULT_CHAR.charCodeAt(0)

  // the frame, one entry per bit, in the order it leaves the pin
  const data = Array.from({ length: 8 }, (_, k) => ((byte >> k) & 1) as 0 | 1)
  const ones = data.reduce<number>((a, b) => a + b, 0)
  const frame: { name: string; level: 0 | 1 }[] = [
    { name: "시작", level: 0 },
    ...data.map((level, k) => ({ name: `D${k}`, level })),
    ...(parity === "none" ? [] : [{ name: "검증", level: ((parity === "even" ? ones : ones + 1) % 2) as 0 | 1 }]),
    { name: "정지", level: 1 },
  ]
  const n = IDLE + frame.length + IDLE

  // receiver: sample k sits (k + 0.5) of ITS bit times after the start edge
  const rate = 1 + drift / 100
  const samples = frame.map((_, k) => {
    const at = (k + 0.5) / rate // in transmitter bit times
    const slot = Math.floor(at)
    const level: 0 | 1 = slot < frame.length ? frame[slot].level : 1 // past the stop bit the line idles high
    return { at, level, ok: slot === k }
  })
  const rxByte = samples.slice(1, 9).reduce((acc, s, k) => acc | (s.level << k), 0)
  const framingError = samples[samples.length - 1].level === 0
  const firstBad = samples.findIndex((s) => !s.ok)
  const lastShift = Math.abs(samples[samples.length - 1].at - (frame.length - 0.5))

  const tx: Level[] = [1, 1, ...frame.map((b) => b.level), 1, 1]
  const rx: Level[] = [1, 1, ...samples.map((s) => s.level), 1, 1]
  const spans: TimingSpan[] = [
    { from: 0, to: IDLE, label: "유휴" },
    ...frame.map((b, k) => ({ from: IDLE + k, to: IDLE + k + 1, label: b.name, highlight: !samples[k].ok })),
    { from: n - IDLE, to: n, label: "유휴" },
  ]
  const marks: TimingMark[] = samples.map((s) => ({ at: Math.min(n, IDLE + s.at), color: s.ok ? trace.good : trace.power }))

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  const bitTime = 1 / Number(baud)
  const sending = pos == null ? null : frame[Math.floor(pos) - IDLE]

  let tone: "neutral" | "good" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    note = sending ? `전송 중 「${sending.name}」: TX 라인이${sending.level ? "높음" : "낮음"} 레벨, 유지 ${formatSI(bitTime, "s")}。` : "회선 유휴: TX는 하이 레벨을 유지합니다."
  } else if (firstBad >= 0) {
    tone = "bad"
    note = `편차 ${sig(Math.abs(drift))}%: 오차가 비트마다 누적되어 「${frame[firstBad].name}」부터 샘플링 지점이 인접 비트로 밀려 들어갔습니다. 수신단이 읽은 값: ${hex(rxByte)}${rxByte === byte ? "(이 글자는 우연히 잘 읽혔을 뿐이고, 다른 글자였다면 틀렸을 것)" : `, 그게 아니라 ${hex(byte)}`}${framingError ? ", 정지 비트도 0으로 읽어 프레임 오류 발생" : ""}。`
  } else if (drift === 0) {
    tone = "good"
    note = "양쪽 보드레이트가 완전히 같음: 모든 샘플링 지점(세로 점선)이 각 비트의 정중앙에 놓입니다."
  } else {
    tone = "good"
    note = `수신단${drift > 0 ? "빠름" : "느림"} ${sig(Math.abs(drift))}%: 샘플링 지점이 한 비트마다 점점 ${drift > 0 ? "앞당겨짐" : "뒤짐"}, 정지 비트에 이르러 누적 편차가 ${fixed(lastShift, 2)} 비트, 아직 비트 안이라 읽히는 값은 여전히 ${hex(byte)}。`
  }
  if (!valid && pos == null) note = `입력란에 출력 가능한 ASCII 문자가 아니면 ${DEFAULT_CHAR} 키로 보냅니다.${note}`

  return (
    <Lab
      title="시리얼 데이터 한 프레임"
      hint="위쪽 줄은 TX 선의 파형, 아래쪽 줄은 수신측이 읽은 각 비트입니다. 보드레이트 편차를 드래그하여 샘플링 지점(세로 점선)이 어떻게 어긋나는지 보세요."
      onReset={() => {
        setText(DEFAULT_CHAR)
        setBaud("9600")
        setParity("none")
        setDrift(2)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "TX", values: tx },
            { label: "읽은 값", values: rx, color: trace.second },
          ]}
          spans={spans}
          marks={marks}
          cursor={pos ?? undefined}
          minSlot={28}
          ariaLabel={`시리얼 프레임 타이밍도: 문자 ${charName(byte)}, TX 선과 수신측이 읽은 비트`}
        />
        <p className="mt-2 text-caption text-muted-foreground">세로 점선은 수신측의 샘플링 시점입니다. 배경색이 칠해진 비트는 샘플링 지점이 이미 다른 비트 위에 떨어진 것입니다.</p>
      </LabStage>
      <LabControls>
        <ControlField label="보낼 문자">
          <Input aria-label="보낼 문자" className="w-16 text-center" value={text} onChange={(e) => setText(e.target.value.slice(-1))} />
          <Button onClick={() => setPos(0)}>프레임 전송</Button>
        </ControlField>
        <ControlField label="보드레이트">
          <Segmented
            aria-label="보드레이트"
            value={baud}
            onValueChange={setBaud}
            options={[
              { value: "9600", label: "9600" },
              { value: "115200", label: "115200" },
            ]}
          />
        </ControlField>
        <ControlField label="패리티 비트">
          <Segmented
            aria-label="패리티 비트"
            value={parity}
            onValueChange={setParity}
            options={[
              { value: "none", label: "없음" },
              { value: "even", label: "짝수 패리티" },
              { value: "odd", label: "홀수 패리티" },
            ]}
          />
        </ControlField>
        <SliderField label="수신측 보드레이트 편차" value={drift} onChange={setDrift} min={-10} max={10} step={0.5} format={(v) => `${v > 0 ? "+" : ""}${sig(v)}%`} />
      </LabControls>
      <LabReadouts>
        <Readout label="송신" value={`${charName(byte)} = ${hex(byte)}`} sub={`이진수 ${bin(byte)}, 최하위 비트(LSB)부터 전송`} />
        <Readout label="비트당 시간" value={formatSI(bitTime, "s")} sub={`한 프레임 ${frame.length} 비트, ${formatSI(frame.length * bitTime, "s")}`} />
        <Readout
          label="수신측이 읽은 값"
          value={`${hex(rxByte)}${rxByte >= 0x20 && rxByte <= 0x7e ? ` ${charName(rxByte)}` : ""}`}
          sub={framingError ? "프레임 오류: 정지 비트가 1이 아님" : rxByte === byte ? "보낸 값과 일치" : "잘못 읽음"}
          color={trace.second}
        />
        <Readout label="정지 비트 시점의 편차" value={`${fixed(lastShift, 2)} 비트`} sub="0.5 비트를 넘으면 잘못 샘플링됨" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
