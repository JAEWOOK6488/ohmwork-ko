import * as React from "react"
import { catVar } from "@/lib/categorical"
import { cn } from "@/lib/utils"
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
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { hex, parseHex } from "./shared"

const DEFAULT_MASTER = 0xa5
const DEFAULT_SLAVE = 0x3c
/** Slots in the diagram: 0 idle · 1 CS low · 2–17 eight clock periods (two slots each) · 18 CS still low · 19 idle. */
const N = 20
/** Animation speed of the cursor, slots per second. */
const SPEED = 5
const MOSI_COLOR = trace.second
const MISO_COLOR = trace.third

/**
 * The four lines of one byte exchange in SPI mode 0–3 (mode = CPOL·2 + CPHA).
 * Period k (k = 0 is the MSB) has its leading clock edge at slot 2 + 2k and
 * its trailing edge at 3 + 2k.
 *   CPHA 0: data changes on trailing edges, is sampled on leading edges
 *   CPHA 1: data changes on leading edges, is sampled on trailing edges
 */
function buildWaves(mode: number, master: number, slave: number) {
  const cpol = ((mode >> 1) & 1) as 0 | 1
  const cpha = (mode & 1) as 0 | 1
  const active = (1 - cpol) as 0 | 1
  const bitOf = (byte: number, k: number) => ((byte >> (7 - k)) & 1) as 0 | 1
  const cs: Level[] = []
  const sck: Level[] = []
  const mosi: Level[] = []
  const miso: Level[] = []
  for (let slot = 0; slot < N; slot++) {
    const selected = slot >= 1 && slot <= 18
    cs.push(selected ? 0 : 1)
    sck.push(slot >= 2 && slot <= 17 && slot % 2 === 0 ? active : cpol)
    // which bit sits on the data lines during this slot
    let k = cpha ? Math.floor((slot - 2) / 2) : Math.floor((slot - 1) / 2)
    if (cpha && slot === 18) k = 7 // no clock edge left to shift it away
    const live = selected && k >= 0 && k <= 7
    mosi.push(live ? bitOf(master, k) : "x")
    miso.push(!selected ? "z" : live ? bitOf(slave, k) : "x")
  }
  /** Slot positions of the eight sampling edges. */
  const edges = Array.from({ length: 8 }, (_, k) => (cpha ? 3 : 2) + 2 * k)
  /** Each data bit is valid for one slot either side of its sampling edge. */
  const spans: TimingSpan[] = edges.map((e, k) => ({ from: e - 1, to: e + 1, label: `b${7 - k}` }))
  return { cs, sck, mosi, miso, edges, spans, cpol, cpha }
}

/** Eight cells, MSB on the left. Bits that arrived from the other side are tinted and take that side's colour. */
function ShiftRegister({ title, value, arrived, ownColor, otherColor, caption }: { title: string; value: number; arrived: number; ownColor: string; otherColor: string; caption: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-caption">
        <span className="font-medium">{title}</span>
        <span className="tabular text-muted-foreground">{hex(value)}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 8 }, (_, j) => {
          const foreign = j >= 8 - arrived
          return (
            <span key={j} className={cn("tabular grid h-7 min-w-0 flex-1 place-items-center rounded-sm border text-body font-medium", foreign && "bg-muted")} style={{ color: foreign ? otherColor : ownColor }}>
              {(value >> (7 - j)) & 1}
            </span>
          )
        })}
      </div>
      <p className="mt-1.5 text-caption text-muted-foreground">{caption}</p>
    </div>
  )
}

/**
 * One byte exchanged over SPI: CS, SCK, MOSI and MISO in any of the four
 * modes, the sampling edges marked, and the two shift registers that swap
 * their contents one bit per clock.
 */
export function SpiLab() {
  const [mode, setMode] = React.useState<"0" | "1" | "2" | "3">("0")
  const [masterText, setMasterText] = React.useState("A5")
  const [slaveText, setSlaveText] = React.useState("3C")
  /** Bits exchanged so far when the picture stands still. */
  const [step, setStep] = React.useState(3)
  /** Cursor position while the exchange is being played; null when still. */
  const [anim, setAnim] = React.useState<number | null>(null)

  const masterParsed = parseHex(masterText)
  const slaveParsed = parseHex(slaveText)
  const master = masterParsed ?? DEFAULT_MASTER
  const slave = slaveParsed ?? DEFAULT_SLAVE
  const { cs, sck, mosi, miso, edges, spans, cpol, cpha } = React.useMemo(() => buildWaves(Number(mode), master, slave), [mode, master, slave])

  useFrame(
    (dt) =>
      setAnim((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= N ? null : next
      }),
    anim != null,
  )

  // k bits have been exchanged once the cursor has passed k sampling edges
  const k = anim == null ? step : edges.filter((e) => e <= anim).length
  const cursor = anim != null ? anim : k === 0 ? 1.5 : k >= 8 ? undefined : edges[k - 1] + 0.5
  const masterNow = ((master << k) | (slave >> (8 - k))) & 0xff
  const slaveNow = ((slave << k) | (master >> (8 - k))) & 0xff
  const rising = cpol === cpha

  let tone: "neutral" | "good" = "neutral"
  let note: string
  if (k === 0) {
    note = `칩 선택(CS)을 LOW로 내리면 전송이 시작되고, 클록은 아직 움직이지 않습니다. 마스터는 ${hex(master)}을 보내고, 슬레이브는 ${hex(slave)}을 회신할 준비를 합니다. 둘 다 MSB부터 먼저 보냅니다.`
  } else if (k < 8) {
    note = `샘플링 에지 ${k} 개가 지나면: 마스터의 상위 ${k} 비트가 이미 슬레이브로 들어갔고, 슬레이브의 상위 ${k} 비트도 마스터로 들어왔습니다. 양쪽이 동시에 송신하고 동시에 수신합니다.`
  } else {
    tone = "good"
    note = `클록 8개가 지나면 두 레지스터의 내용이 정확히 맞바뀌어, 마스터가 받은 값 ${hex(slave)}, 슬레이브가 받은 값 ${hex(master)}. 모드 ${mode} 는 ${rising ? "상승" : "하강"} 엣지에서 샘플링합니다.`
  }
  const fixes = [masterParsed == null && `마스터 바이트가 00–FF 범위의 16진수가 아니므로 다음에 따라 ${hex(DEFAULT_MASTER)} 로 처리합니다.`, slaveParsed == null && `슬레이브 바이트가 00–FF 범위의 16진수가 아니므로 다음에 따라 ${hex(DEFAULT_SLAVE)} 로 처리합니다.`].filter(Boolean)
  if (fixes.length) note = `${fixes.join("")}${note}`

  return (
    <Lab
      title="SPI: 한 바이트 교환"
      hint="네 가지 모드를 전환하며 클록의 유휴 레벨과 샘플링 엣지(세로 점선)가 어떻게 바뀌는지 확인하세요. 클록 수를 드래그해 두 시프트 레지스터가 비트 단위로 교환되는 모습을 보세요."
      onReset={() => {
        setMode("0")
        setMasterText("A5")
        setSlaveText("3C")
        setStep(3)
        setAnim(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "CS", values: cs, color: catVar("gray") },
            { label: "SCK", values: sck },
            { label: "MOSI", values: mosi, color: MOSI_COLOR },
            { label: "MISO", values: miso, color: MISO_COLOR },
          ]}
          spans={spans}
          marks={edges.map((at) => ({ at, color: trace.good }))}
          cursor={cursor}
          ariaLabel={`SPI 모드 ${mode} 타이밍 다이어그램: 마스터 송신 ${hex(master)}, 슬레이브 응답 ${hex(slave)}`}
        />
        <p className="mt-2 text-caption text-muted-foreground">세로 점선은 샘플링 엣지이며, 양쪽 모두 이 순간에 데이터선을 읽습니다. 이중선은 「무관」, 점선은 고임피던스입니다.</p>
        <div className="mt-4 grid gap-x-6 gap-y-4 @lg:grid-cols-2">
          <ShiftRegister title="마스터의 시프트 레지스터" value={masterNow} arrived={k} ownColor={MOSI_COLOR} otherColor={MISO_COLOR} caption="왼쪽 끝으로 출력 → MOSI, MISO → 오른쪽 끝으로 입력" />
          <ShiftRegister title="슬레이브의 시프트 레지스터" value={slaveNow} arrived={k} ownColor={MISO_COLOR} otherColor={MOSI_COLOR} caption="왼쪽 끝으로 출력 → MISO, MOSI → 오른쪽 끝으로 입력" />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="SPI 모드">
          <Segmented
            aria-label="SPI 모드"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "0", label: "모드 0" },
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
            ]}
          />
        </ControlField>
        <SliderField
          label="경과한 클록 수"
          value={k}
          onChange={(v) => {
            setAnim(null)
            setStep(Math.round(v))
          }}
          min={0}
          max={8}
          step={1}
          format={(v) => `${v} / 8`}
        />
        <ControlField label="마스터 송신(16진수)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="마스터가 송신한 바이트, 16진수" className="w-16" value={masterText} maxLength={4} onChange={(e) => setMasterText(e.target.value)} />
          <Button
            onClick={() => {
              setStep(8)
              setAnim(0)
            }}
          >
            한 바이트 교환
          </Button>
        </ControlField>
        <ControlField label="슬레이브 응답(16진수)">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="슬레이브가 응답한 바이트, 16진수" className="w-16" value={slaveText} maxLength={4} onChange={(e) => setSlaveText(e.target.value)} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="모드" value={`모드 ${mode}`} sub={`CPOL = ${cpol}，CPHA = ${cpha}`} />
        <Readout label="클록 유휴 시" value={cpol ? "하이 레벨" : "로우 레벨"} />
        <Readout label="샘플링 엣지" value={rising ? "상승 엣지" : "하강 엣지"} sub={`각 주기의 ${cpha ? "두" : "첫"} 번째 엣지`} color={trace.good} />
        <Readout label="마스터 레지스터" value={hex(masterNow)} color={MOSI_COLOR} />
        <Readout label="슬레이브 레지스터" value={hex(slaveNow)} color={MISO_COLOR} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
