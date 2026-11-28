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
  SwitchField,
  Timing,
  formatSI,
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { bin, hex, parseHex } from "./shared"

const DEFAULT_ADDR = 0x48
const DEFAULT_DATA = 0x5a
/** Animation speed of the cursor, slots per second (one bit is three slots). */
const SPEED = 10

interface Bit {
  name: string
  level: 0 | 1
  /** The slave drives SDA during this bit. */
  bySlave?: boolean
}

/**
 * Build the two waveforms of one single-byte transfer.
 * Every bit takes three slots with SCL low · high · low, so SDA (which only
 * changes at a bit boundary) always changes in the middle of an SCL-low
 * stretch and is steady while SCL is high. Start and stop are the two places
 * where SDA moves while SCL is high.
 */
function buildFrame(addr: number, read: boolean, data: number, online: boolean) {
  const bits: Bit[] = []
  for (let k = 6; k >= 0; k--) bits.push({ name: `A${k}`, level: ((addr >> k) & 1) as 0 | 1 })
  bits.push({ name: read ? "R" : "W", level: read ? 1 : 0 })
  // 9th clock: the addressed slave pulls SDA low. Nobody there: the pull-up keeps it high.
  bits.push(online ? { name: "ACK", level: 0, bySlave: true } : { name: "NACK", level: 1 })
  if (online) {
    for (let k = 7; k >= 0; k--) bits.push({ name: `D${k}`, level: ((data >> k) & 1) as 0 | 1, bySlave: read })
    // write: the slave acknowledges. read: the master answers NACK after the last byte it wants.
    bits.push(read ? { name: "NACK", level: 1 } : { name: "ACK", level: 0, bySlave: true })
  }

  // idle, idle, START (SDA falls while SCL is high), then SCL goes low
  const scl: Level[] = [1, 1, 1, 0]
  const sda: Level[] = [1, 1, 0, 0]
  const spans: TimingSpan[] = [{ from: 2, to: 4, label: "시작" }]
  for (const b of bits) {
    const from = scl.length
    scl.push(0, 1, 0)
    sda.push(b.level, b.level, b.level)
    spans.push({ from, to: from + 3, label: b.name, highlight: b.bySlave })
  }
  // SDA is brought low while SCL is low, SCL rises, then STOP: SDA rises while SCL is high
  const from = scl.length
  scl.push(0, 1, 1, 1, 1)
  sda.push(0, 0, 1, 1, 1)
  spans.push({ from, to: from + 3, label: "정지" })
  return { bits, scl, sda, spans }
}

/**
 * One I²C transfer drawn bit by bit: start, 7-bit address, R/W, ACK, a data
 * byte, ACK, stop. Take the slave off the bus and the address goes
 * unanswered (NACK), so the master stops right there.
 */
export function I2cFrameLab() {
  const [addrText, setAddrText] = React.useState("48")
  const [dataText, setDataText] = React.useState("5A")
  const [dir, setDir] = React.useState<"w" | "r">("w")
  const [online, setOnline] = React.useState(true)
  const [pos, setPos] = React.useState<number | null>(null)

  const addrParsed = parseHex(addrText, 0x7f)
  const dataParsed = parseHex(dataText, 0xff)
  const addr = addrParsed ?? DEFAULT_ADDR
  const data = dataParsed ?? DEFAULT_DATA
  const read = dir === "r"
  const { bits, scl, sda, spans } = React.useMemo(() => buildFrame(addr, read, data, online), [addr, read, data, online])
  const n = scl.length
  const firstByte = (addr << 1) | (read ? 1 : 0)
  const reserved = addr < 0x08 || addr > 0x77

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    // spans[0] is the start condition, spans[1 … bits.length] the bits, the last one the stop condition
    const idx = spans.findIndex((s) => pos >= s.from && pos < s.to)
    const bit = idx >= 1 && idx <= bits.length ? bits[idx - 1] : undefined
    if (idx < 0) note = "버스 유휴: SCL과 SDA 모두 풀업 저항에 의해 하이 레벨로 당겨져 있습니다."
    else if (idx === 0) note = "시작 조건: SCL이 여전히 하이일 때 SDA를 먼저 로우로 당깁니다. 모든 슬레이브가 주소를 듣기 시작합니다."
    else if (!bit) note = "정지 조건: SCL이 먼저 하이로 돌아가고 SDA가 그 뒤에 올라갑니다. 버스가 비었습니다."
    else if (bit.name === "ACK") note = "ACK 비트: 슬레이브가 SDA를 로우로 당겨 '수신함'을 알립니다."
    else if (bit.name === "NACK") note = online ? "마스터가 SDA를 로우로 당기지 않음(NACK): 이것이 마스터가 읽을 마지막 바이트입니다." : "ACK 비트: 아무도 SDA를 로우로 당기지 않아 하이 상태로 남습니다(NACK)."
    else if (bit.name === "R" || bit.name === "W") note = `R/W 비트 = ${bit.level}: 마스터가 ${bit.level ? "읽기" : "쓰기"}。`
    else if (bit.name.startsWith("A")) note = `주소 비트 ${bit.name} = ${bit.level}, 최상위 비트부터 보냅니다.`
    else note = `데이터 비트 ${bit.name} = ${bit.level}, ${bit.bySlave ? "슬레이브" : "호스트"}가 보냅니다.`
  } else if (!online) {
    tone = "bad"
    note = `주소 ${hex(addr)} 에 응답하는 슬레이브가 없습니다: 9번째 클럭에서 아무도 SDA를 로우로 당기지 않아 풀업 저항이 하이 상태를 유지합니다. 이것이 NACK입니다. 마스터는 이를 확인한 뒤 바로 정지 조건을 보내고, 데이터는 전송되지 않습니다.`
  } else if (read) {
    note = `읽기: 주소 뒤의 R/W 비트는 1입니다. 슬레이브가 응답한 뒤 SDA를 넘겨받아 ${hex(data)}를 보냅니다 (음영 표시된 비트는 모두 슬레이브가 구동합니다). 마스터는 마지막 바이트를 다 받은 뒤 NACK을 보내 '더 보낼 필요 없음'을 알립니다.`
  } else {
    note = `쓰기: 마스터가 주소 ${hex(addr)} 과 R/W 비트 0을 보내면, 슬레이브가 SDA를 로우로 당겨 응답합니다. 마스터는 데이터 ${hex(data)}를 보내고, 슬레이브가 다시 응답한 뒤 마지막은 정지 조건입니다.`
  }
  if (pos == null) {
    const fixes = [addrParsed == null && `주소가 00–7F 범위의 16진수가 아니면 ${hex(DEFAULT_ADDR)} 로 처리합니다.`, dataParsed == null && `데이터가 00–FF 범위의 16진수가 아니면 ${hex(DEFAULT_DATA)} 로 처리합니다.`].filter(Boolean)
    if (fixes.length) note = `${fixes.join("")}${note}`
    else if (reserved && online) {
      tone = "warn"
      note = `${hex(addr)} 은(는) 예약 주소(0x00–0x07, 0x78–0x7F)에 속하며, 일반 소자는 이 주소를 사용하지 않습니다.${note}`
    }
  }

  return (
    <Lab
      title="I²C 전송 한 번"
      hint="주소, 읽기/쓰기 방향, 데이터를 바꿔 가며 두 선의 파형을 확인해 보세요. 그다음 슬레이브를 떼어 내고 다시 해 보세요."
      onReset={() => {
        setAddrText("48")
        setDataText("5A")
        setDir("w")
        setOnline(true)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "SCL", values: scl },
            { label: "SDA", values: sda, color: trace.second },
          ]}
          spans={spans}
          cursor={pos ?? undefined}
          minSlot={9}
          ariaLabel={`I²C 타이밍 다이어그램: 주소 ${hex(addr)} ${read ? "읽기" : "쓰기"}한 바이트`}
        />
        <p className="mt-2 text-caption text-muted-foreground">음영 표시된 비트는 슬레이브가 SDA를 구동합니다. SDA는 SCL이 로우일 때만 변하며, 시작 및 정지 조건은 예외입니다.</p>
      </LabStage>
      <LabControls>
        <ControlField label="슬레이브 주소 (7비트, 16진수)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="슬레이브 주소, 16진수" className="w-16" value={addrText} maxLength={4} onChange={(e) => setAddrText(e.target.value)} />
          <Button onClick={() => setPos(0)}>프레임 전송</Button>
        </ControlField>
        <ControlField label="데이터 바이트 (16진수)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="데이터 바이트, 16진수" className="w-16" value={dataText} maxLength={4} onChange={(e) => setDataText(e.target.value)} />
        </ControlField>
        <ControlField label="방향">
          <Segmented
            aria-label="방향"
            value={dir}
            onValueChange={setDir}
            options={[
              { value: "w", label: "마스터 쓰기" },
              { value: "r", label: "마스터 읽기" },
            ]}
          />
        </ControlField>
        <SwitchField label="슬레이브 연결됨" checked={online} onChange={setOnline} hint="끄기: 이 주소에는 소자가 없습니다" />
      </LabControls>
      <LabReadouts>
        <Readout label="7비트 주소" value={hex(addr)} sub={`이진수 ${bin(addr, 7)}`} />
        <Readout label="버스에서 보내는 첫 번째 바이트" value={hex(firstByte)} sub="주소를 1비트 왼쪽으로 이동, 최하위 비트가 R/W 비트" />
        <Readout label="데이터" value={online ? hex(data) : "전송 안 됨"} sub={online ? (read ? "슬레이브 → 마스터" : "마스터 → 슬레이브") : "주소에 응답 없음"} color={trace.second} />
        <Readout label="SCL 펄스" value={`${bits.length} 개`} sub={`100 kHz 에서 약 ${formatSI(bits.length / 100e3, "s")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
