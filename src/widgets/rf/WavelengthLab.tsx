import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Readout, SliderField, TAU, Tex, formatSI, trace, usePlayback, useTime } from "@/lab"
import { C0, Canvas, formatLength } from "./kit"

const F_MIN = 1e5
const F_MAX = 1e11
const DECADES = 6

const LICENSED = catVar("purple")
const FREE = catVar("teal")

interface Band {
  id: string
  /** Text on the quick-jump button; bands without one are only found by dragging. */
  chip?: string
  /** 0: licensed services (upper row). 1: licence-free bands (lower row). */
  row: 0 | 1
  /** [low, high] in Hz. A service may own several pieces. */
  ranges: [number, number][]
  /** Where the button lands. */
  jump: number
  note: string
}

/* Allocations differ by country; these are the commonly quoted edges. */
const BANDS: Band[] = [
  {
    id: "mw",
    chip: "중파 방송",
    row: 0,
    ranges: [[526.5e3, 1606.5e3]],
    jump: 1e6,
    note: "중파 방송(526.5–1606.5 kHz): 진폭 변조(AM) 방송국. 파장이 수백 미터여서 지면을 따라 언덕을 돌아 전달되며, 밤에는 전리층에 반사되어 천 킬로미터 이상 떨어진 곳까지 닿기도 합니다.",
  },
  {
    id: "nfc",
    chip: "NFC",
    row: 1,
    ranges: [[13.553e6, 13.567e6]],
    jump: 13.56e6,
    note: "13.56 MHz: NFC 및 교통카드, 출입카드. 파장은 22 m이지만 카드 인식 거리는 겨우 몇 센티미터뿐이며, 방사되는 전자기파가 아니라 두 코일 사이의 자기장 결합으로 동작합니다.",
  },
  {
    id: "fm",
    chip: "FM 방송",
    row: 0,
    ranges: [[87.5e6, 108e6]],
    jump: 98e6,
    note: "FM 방송(87.5–108 MHz): 파장이 약 3 m라 거의 가시권 안에서만 전달됩니다. 그래서 도시마다 자체 송신탑이 있습니다.",
  },
  {
    id: "433",
    chip: "433 MHz",
    row: 1,
    ranges: [[433.05e6, 434.79e6]],
    jump: 433.92e6,
    note: "433 MHz 면허 불요 대역(433.05–434.79 MHz): 자동차 키, 리모컨 콘센트, 무선 초인종. 회절 성능은 좋지만 전체 대역폭이 1.74 MHz뿐이어서 전송 속도가 빠르지 않습니다.",
  },
  {
    id: "868",
    chip: "868 MHz",
    row: 1,
    ranges: [[863e6, 870e6]],
    jump: 868e6,
    note: "868 MHz(863–870 MHz): 유럽의 면허 불요 대역으로, LoRa와 무선 검침에 사용됩니다. 중국의 LoRa 장비는 주로 470–510 MHz를 사용합니다.",
  },
  {
    id: "915",
    chip: "915 MHz",
    row: 1,
    ranges: [[902e6, 928e6]],
    jump: 915e6,
    note: "915 MHz(902–928 MHz): 아메리카 대륙의 면허 불요 대역으로, LoRa와 Z-Wave에 사용됩니다. 중국과 유럽에서는 이 대역이 다른 용도에 배정되어 임의로 사용할 수 없습니다.",
  },
  {
    id: "gnss",
    chip: "GPS L1",
    row: 0,
    ranges: [[1559e6, 1610e6]],
    jump: 1575.42e6,
    note: "위성항법 L1(1575.42 MHz): GPS L1과 북두 B1C가 모두 이 주파수를 중심으로 합니다. 위성은 2만 km 밖에 있어 지상에 도달한 신호는 잡음보다 약하므로, 확산 스펙트럼 기술로 걸러 내야 합니다.",
  },
  {
    id: "cell",
    chip: "셀룰러",
    row: 0,
    ranges: [
      [703e6, 960e6],
      [1710e6, 2200e6],
      [2300e6, 2400e6],
      [2496e6, 2690e6],
      [3300e6, 4200e6],
      [4400e6, 5000e6],
    ],
    jump: 1.8e9,
    note: "셀룰러 이동통신(2G–5G): 국가마다 할당이 달라 대체로 700–960 MHz, 1.7–2.7 GHz, 3.3–5 GHz 대역에 몰려 있습니다. 통신사가 면허를 사들여 독점적으로 사용합니다.",
  },
  {
    id: "2g4",
    chip: "2.4 GHz",
    row: 1,
    ranges: [[2400e6, 2483.5e6]],
    jump: 2.45e9,
    note: "2.4 GHz 면허 불요 대역(2400–2483.5 MHz): 전 세계 공통으로 사용됩니다. Wi-Fi, 블루투스, Zigbee, 무선 마우스, 전자레인지가 모두 이 83.5 MHz 안에 몰려 있습니다.",
  },
  {
    id: "wifi5",
    chip: "5 GHz Wi-Fi",
    row: 1,
    ranges: [[5150e6, 5850e6]],
    jump: 5.5e9,
    note: "5 GHz Wi-Fi(5150–5850 MHz, 국가별로 개방되는 세부 대역이 다름): 사용 가능한 대역폭이 2.4 GHz 대역의 몇 배이며 더 빠르고 간섭도 적지만, 벽 투과력은 더 떨어집니다.",
  },
  {
    id: "mmw",
    chip: "5G 밀리미터파",
    row: 0,
    ranges: [[24.25e9, 29.5e9]],
    jump: 28e9,
    note: "5G 밀리미터파(24.25–29.5 GHz 대역): 채널 하나의 폭이 수백 MHz에 이르러 속도가 매우 빠르지만, 벽 하나나 나무 한 그루에도 차단됩니다.",
  },
  {
    id: "60g",
    row: 1,
    ranges: [[57e9, 66e9]],
    jump: 60e9,
    note: "60 GHz 면허 불요 대역(57–66 GHz): WiGig 및 제스처·존재 감지 레이더에 사용됩니다. 산소가 이 주파수를 흡수하고 벽도 투과하지 못해 대개 한 방 안에서만 쓰입니다.",
  },
  {
    id: "radar",
    row: 0,
    ranges: [[76e9, 81e9]],
    jump: 77e9,
    note: "차량용 밀리미터파 레이더(76–81 GHz): 파장이 4 mm 미만이어서 안테나 배열 전체를 칩 패키지 위에 직접 구현할 수 있습니다.",
  },
]

/* ITU band names. Each runs from the previous `to` up to its own. */
const ITU = [
  { to: 3e5, code: "LF", name: "저주파(장파)", note: "저주파(장파): 파장이 수 km에 달하며, 지면을 따라 수천 km까지 전달되어 항법과 시각 동기에 쓰입니다. 사용 가능한 대역폭이 매우 작아 데이터는 많이 보낼 수 없습니다." },
  { to: 3e6, code: "MF", name: "중주파(중파)", note: "중주파: 중파 방송 외에 해상 통신과 아마추어 무선에도 쓰입니다. 파장이 수백 미터여서 안테나는 철탑이나 긴 선로여야 합니다." },
  { to: 3e7, code: "HF", name: "고주파(단파)", note: "고주파(단파): 전리층에 반사되어 지상으로 돌아올 수 있어, 한 번 튀는 것만으로 천 km 이상 전달됩니다. 단파 방송, 원양 통신, 아마추어 무선에 사용됩니다." },
  { to: 3e8, code: "VHF", name: "초단파(VHF)", note: "초단파(VHF): 무전기, 항공 통신, FM 방송. 전리층에서 더 이상 반사되지 않아 대체로 가시거리 안에서 전파됩니다." },
  { to: 3e9, code: "UHF", name: "극초단파(UHF)", note: "극초단파(UHF): TV, 무전기, 휴대전화, Wi-Fi, 블루투스가 모두 이 대역에 있습니다. 안테나 길이는 몇 센티미터에서 수십 센티미터이며, 벽 투과와 회절이 그럭저럭 되어 가장 붐비는 대역입니다." },
  { to: 3e10, code: "SHF", name: "SHF", note: "센티미터파(SHF): 위성 TV, 레이더, 점대점 마이크로파. 대역폭은 넉넉하지만 거의 직진하므로 가림에 취약합니다." },
  { to: Infinity, code: "EHF", name: "밀리미터파(EHF)", note: "밀리미터파(EHF): 대역폭은 매우 크지만 비, 벽, 심지어 나뭇잎에도 신호가 크게 약해집니다. 짧은 거리나 정확히 겨냥한 빔에만 적합합니다." },
]
const ITU_EDGES = [F_MIN, 3e5, 3e6, 3e7, 3e8, 3e9, 3e10, F_MAX]

/** One slider step is 1.4%, so a band narrower than that is still "hit" when the frequency lands right beside it. */
const NEAR = 1.015

function findBand(f: number): { band: Band; inside: boolean } | undefined {
  const order = [...BANDS.filter((b) => b.row === 1), ...BANDS.filter((b) => b.row === 0)]
  const inside = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo && f <= hi))
  if (inside) return { band: inside, inside: true }
  const near = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo / NEAR && f <= hi * NEAR))
  return near ? { band: near, inside: false } : undefined
}

/** What a quarter-wave antenna of this size looks like in practice. */
function antennaSize(quarter: number): string {
  if (quarter >= 100) return "수백 미터 높이의 철탑"
  if (quarter >= 10) return "높이 수십 미터의 탑"
  if (quarter >= 1) return "몇 미터 길이의 연장 막대"
  if (quarter >= 0.1) return "막대 하나"
  if (quarter >= 0.01) return "회로 기판 위에 그려 넣을 수 있음"
  if (quarter >= 0.001) return "손톱 위에 한 줄로 놓을 수 있음"
  return "칩 패키지 안에 넣을 수 있음"
}

const TICKS = ["100 kHz", "1 MHz", "10 MHz", "100 MHz", "1 GHz", "10 GHz", "100 GHz"]

/** The radio spectrum on a log axis: who lives where, and a cursor at the current frequency. */
function SpectrumStrip({ f, activeId }: { f: number; activeId?: string }) {
  const ituIndex = ITU.findIndex((b) => f < b.to)
  return (
    <Canvas height={78} label="100 kHz~100 GHz 무선 주파수 스펙트럼: 윗줄은 면허가 필요한 서비스, 아랫줄은 면허 불필요 대역, 세로선은 현재 주파수">
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const fx = (hz: number) => x0 + (Math.log10(hz / F_MIN) / DECADES) * pw
        const sparse = pw < 420
        const cx = fx(f)
        return (
          <>
            {/* ITU band names */}
            {ITU.map((b, i) => (
              <Label key={b.code} x={(fx(ITU_EDGES[i]) + fx(ITU_EDGES[i + 1])) / 2} y={13} size={12} weight={i === ituIndex ? 600 : 400} color={i === ituIndex ? "var(--foreground)" : "var(--faint-foreground)"}>
                {b.code}
              </Label>
            ))}
            {ITU_EDGES.slice(1, -1).map((edge) => (
              <line key={edge} x1={fx(edge)} x2={fx(edge)} y1={3} y2={56} stroke="var(--border)" strokeWidth={1} />
            ))}
            {/* the two rows */}
            <rect x={x0} y={20} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            <rect x={x0} y={38} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            {BANDS.flatMap((b) =>
              b.ranges.map(([lo, hi], i) => {
                const width = Math.max(3, fx(hi) - fx(lo))
                return (
                  <rect
                    key={`${b.id}${i}`}
                    x={(fx(lo) + fx(hi)) / 2 - width / 2}
                    y={b.row === 0 ? 20 : 38}
                    width={width}
                    height={14}
                    rx={1.5}
                    fill={b.row === 0 ? LICENSED : FREE}
                    opacity={b.id === activeId ? 1 : 0.4}
                    stroke="none"
                  />
                )
              }),
            )}
            {/* frequency axis */}
            <line x1={x0} x2={x0 + pw} y1={56} y2={56} stroke="var(--input)" strokeWidth={1} />
            {TICKS.map((text, i) => {
              const x = x0 + (pw * i) / DECADES
              const labelled = !sparse || i % 2 === 0
              return (
                <g key={text}>
                  <line x1={x} x2={x} y1={56} y2={labelled ? 61 : 59} stroke="var(--input)" strokeWidth={1} />
                  {labelled && (
                    <Label x={i === 0 ? x - 6 : i === DECADES ? x + 6 : x} y={74} size={12} anchor={i === 0 ? "start" : i === DECADES ? "end" : "middle"} color="var(--faint-foreground)">
                      {text}
                    </Label>
                  )}
                </g>
              )
            })}
            {/* cursor */}
            <line x1={cx} x2={cx} y1={18} y2={56} strokeWidth={1.5} />
            <path d={`M${cx - 4} 16H${cx + 4}L${cx} 22Z`} fill="currentColor" strokeWidth={1} />
          </>
        )
      }}
    </Canvas>
  )
}

/** A sine wave drifting to the right over a ruler. The ruler re-ranges by decades so 1–10 wavelengths are always on screen. */
function TravellingWave({ wavelength, playing }: { wavelength: number; playing: boolean }) {
  const t = useTime(playing)
  const span = 10 ** Math.ceil(Math.log10(wavelength))
  const cycles = span / wavelength
  return (
    <Canvas height={104} label={`오른쪽으로 전파되는 전자기파, 파장 ${formatLength(wavelength)}，화면 너비 ${formatLength(span)}`}>
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const lpx = pw / cycles
        const shift = t * 0.12 * pw
        const n = 240
        let d = ""
        for (let i = 0; i <= n; i++) {
          const x = (pw * i) / n
          const y = 52 - 18 * Math.sin((TAU * (x - shift)) / lpx)
          d += `${i ? "L" : "M"}${(x0 + x).toFixed(1)} ${y.toFixed(1)}`
        }
        return (
          <>
            <Label x={x0} y={12} anchor="start" size={12} muted>
              파장 하나 λ = {formatLength(wavelength)}
            </Label>
            <path d={`M${x0} 22H${x0 + lpx}M${x0} 18V26M${x0 + lpx} 18V26`} stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <line x1={x0} x2={x0 + pw} y1={52} y2={52} stroke="var(--border)" strokeWidth={1} />
            <path d={d} stroke={trace.voltage} strokeWidth={2} />
            {/* ruler */}
            <line x1={x0} x2={x0 + pw} y1={82} y2={82} stroke="var(--input)" strokeWidth={1} />
            {Array.from({ length: 11 }, (_, i) => {
              const x = x0 + (pw * i) / 10
              return <line key={i} x1={x} x2={x} y1={82} y2={i % 5 === 0 ? 88 : 85} stroke="var(--input)" strokeWidth={1} />
            })}
            <Label x={x0} y={101} anchor="start" size={12} color="var(--faint-foreground)">
              0
            </Label>
            <Label x={x0 + pw / 2} y={101} size={12} color="var(--faint-foreground)">
              {formatLength(span / 2)}
            </Label>
            <Label x={x0 + pw} y={101} anchor="end" size={12} color="var(--faint-foreground)">
              {formatLength(span)}
            </Label>
          </>
        )
      }}
    </Canvas>
  )
}

/** Frequency → wavelength → antenna size, on a map of who uses which part of the spectrum. */
export function WavelengthLab() {
  const [f, setF] = React.useState(2.45e9)
  const playback = usePlayback()
  const wavelength = C0 / f
  const hit = findBand(f)
  const itu = ITU.find((b) => f < b.to) ?? ITU[ITU.length - 1]
  return (
    <Lab title="주파수, 파장, 스펙트럼" hint="주파수를 드래그하거나 자주 쓰는 대역을 클릭해 보세요. 파장이 어떻게 변하는지, 이 주파수를 누가 쓰고 있는지 확인할 수 있습니다." actions={<PlayButton playback={playback} />} onReset={() => setF(2.45e9)}>
      <LabStage>
        <div className="flex flex-col gap-4">
          <TravellingWave wavelength={wavelength} playing={playback.playing} />
          <div>
            <SpectrumStrip f={f} activeId={hit?.band.id} />
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: LICENSED }} />
                윗줄: 면허가 필요한 서비스
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: FREE }} />
                아랫줄: 면허 불필요 대역
              </span>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="주파수 f" value={f} onChange={setF} min={F_MIN} max={F_MAX} log format={(v) => formatSI(v, "Hz", 6)} />
        <ControlField label="자주 쓰는 대역으로 이동">
          {BANDS.filter((b) => b.chip).map((b) => (
            <Button key={b.id} size="sm" aria-pressed={hit?.band.id === b.id && hit.inside} className={hit?.band.id === b.id ? "border-foreground" : undefined} onClick={() => setF(b.jump)}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: b.row === 0 ? LICENSED : FREE }} />
              {b.chip}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>파장 <Tex>{String.raw`\lambda = c/f`}</Tex></>} value={formatLength(wavelength)} color={trace.voltage} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> 안테나</>} value={formatLength(wavelength / 4)} sub={antennaSize(wavelength / 4)} />
        <Readout label={<Tex>{String.raw`\lambda/10`}</Tex>} value={formatLength(wavelength / 10)} sub="도선이 이보다 길면 RF로 취급하세요" />
        <Readout label="해당 대역" value={itu.code} sub={itu.name} />
      </LabReadouts>
      <LabNote>{hit ? `${hit.inside ? "" : "현재 주파수가 이 구간에 바로 인접해 있습니다."}${hit.band.note}` : itu.note}</LabNote>
    </Lab>
  )
}
