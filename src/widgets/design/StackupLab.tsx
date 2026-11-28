import * as React from "react"
import { catVar } from "@/lib/categorical"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, Segmented } from "@/lab"

/*
 * Cross-section of a 2-layer and a 4-layer board. Not to scale: 35 μm of
 * copper on a 1.6 mm board would be a hairline.
 *
 * Canvas 320 × 190. The section spans x 16..180; labels start at x 194.
 *   y  30..37   solder mask (top)          (opening over the pad at x 134..168)
 *   y  37..46   top copper:  trace 20..42, via pad 48..80, trace 96..120, pad 136..166
 *   y  46..148  FR-4          4-layer only: plane L2 at y 62..71, plane L3 at y 123..132,
 *                              both with a clearance hole (50..78) around the via
 *   y 148..157  bottom copper: via pad 48..80, trace 92..160
 *   y 157..164  solder mask (bottom)
 *   via: barrel walls x 56..59 and 69..72 from y 37 to 157, hole 59..69
 *   silkscreen: x 22..44, y 25.5..30
 *   call-outs above the board (baseline y 14): 丝印 at x 33, 过孔 at x 64, 焊盘 at x 151
 */
const XL = 16
const XR = 180
const COPPER = catVar("amber")
const MASK = catVar("green")
const FR4 = catVar("gray")

type Layers = "2" | "4"

interface Callout {
  /** Vertical centre of the band this label points at. */
  at: number
  /** Baseline of the label text. */
  y: number
  text: string
}

const LABELS: Record<Layers, Callout[]> = {
  "2": [
    { at: 33.5, y: 36, text: "솔더 레지스트(녹색 마스크)" },
    { at: 41.5, y: 53.5, text: "상단 구리: 배선과 패드" },
    { at: 97, y: 101, text: "FR-4 기재" },
    { at: 152.5, y: 149, text: "하단 구리" },
    { at: 160.5, y: 176, text: "솔더 마스크" },
  ],
  "4": [
    { at: 33.5, y: 36, text: "솔더 레지스트(녹색 마스크)" },
    { at: 41.5, y: 53.5, text: "L1 상단: 신호" },
    { at: 54, y: 71, text: "프리프레그" },
    { at: 66.5, y: 88.5, text: "L2: 그라운드 평면" },
    { at: 97, y: 106, text: "FR-4 코어" },
    { at: 127.5, y: 123.5, text: "L3: 전원 평면" },
    { at: 140, y: 141, text: "프리프레그" },
    { at: 152.5, y: 158.5, text: "L4 하단: 신호" },
    { at: 160.5, y: 176, text: "솔더 마스크" },
  ],
}

const copper = (x0: number, x1: number, y: number) => <rect key={`${x0}-${y}`} x={x0} y={y} width={x1 - x0} height={9} fill={COPPER} stroke="none" />

/** What a PCB is made of, seen from the side: two layers or four. */
export function StackupLab() {
  const [layers, setLayers] = React.useState<Layers>("2")
  const four = layers === "4"
  return (
    <Lab title="PCB 단면" hint="양면 기판과 4층 기판을 전환해, 기판이 위에서 아래로 어떻게 쌓이는지 보세요. 개략도로 비율은 맞지 않습니다." onReset={() => setLayers("2")}>
      <LabStage>
        <Schematic width={320} height={190} label={four ? "4층 기판의 단면: 신호, 그라운드 평면, 전원 평면, 신호 순이며, 비아 하나가 4층을 관통합니다" : "양면 기판의 단면: 상하 두 층의 구리가 FR-4 기재를 사이에 두고 있으며, 비아 하나가 두 층을 연결합니다"}>
          {/* dielectric */}
          <rect x={XL} y={46} width={XR - XL} height={102} fill={FR4} fillOpacity={0.2} stroke="none" />
          {/* solder mask, top and bottom; it also fills the gaps between outer traces */}
          <rect x={XL} y={30} width={XR - XL} height={16} fill={MASK} fillOpacity={0.6} stroke="none" />
          <rect x={XL} y={148} width={XR - XL} height={16} fill={MASK} fillOpacity={0.6} stroke="none" />
          {/* outer copper */}
          {copper(20, 42, 37)}
          {copper(48, 80, 37)}
          {copper(96, 120, 37)}
          {copper(136, 166, 37)}
          {copper(48, 80, 148)}
          {copper(92, 160, 148)}
          {/* inner planes with a clearance hole around the via */}
          {four && copper(XL, 50, 62)}
          {four && copper(78, XR, 62)}
          {four && copper(XL, 50, 123)}
          {four && copper(78, XR, 123)}
          {/* mask opening over the pad */}
          <rect x={134} y={30} width={34} height={7} fill="var(--sunken)" stroke="none" />
          {/* via: plated barrel and the drilled hole */}
          <rect x={56} y={37} width={3} height={120} fill={COPPER} stroke="none" />
          <rect x={69} y={37} width={3} height={120} fill={COPPER} stroke="none" />
          <rect x={59} y={30} width={10} height={134} fill="var(--sunken)" stroke="none" />
          {/* silkscreen ink on top of the mask */}
          <rect x={22} y={25.5} width={22} height={4.5} fill="var(--background)" stroke="var(--muted-foreground)" strokeWidth={0.75} />
          {/* call-outs above */}
          <g stroke="var(--faint-foreground)" strokeWidth={1}>
            <path d="M33 18V24M64 18V28M151 18V35" />
          </g>
          <Label x={33} y={14}>
            실크스크린
          </Label>
          <Label x={64} y={14}>
            비아
          </Label>
          <Label x={151} y={14}>
            패드
          </Label>
          {/* layer names with leaders */}
          {LABELS[layers].map((c) => (
            <g key={c.y}>
              <path d={`M${XR + 2} ${c.at}L${XR + 10} ${c.y - 4.5}`} stroke="var(--faint-foreground)" strokeWidth={1} />
              <Label x={XR + 14} y={c.y} anchor="start">
                {c.text}
              </Label>
            </g>
          ))}
        </Schematic>
      </LabStage>
      <LabControls>
        <ControlField label="층수">
          <Segmented aria-label="층수" value={layers} onValueChange={setLayers} options={[{ value: "2", label: "2층 기판" }, { value: "4", label: "4층 기판" }]} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="구리층" value={four ? "4층" : "2층"} sub={four ? "신호 – 그라운드 – 전원 – 신호" : "윗층과 아랫층 모두 배선"} />
        <Readout label="흔한 총 기판 두께" value="1.6 mm" />
        <Readout label="자주 쓰는 구리 두께" value="1 oz ≈ 35 μm" sub={four ? "내층은 가끔 0.5 oz 사용" : undefined} />
      </LabReadouts>
      <LabNote>
        {four
          ? "4층 기판은 가운데 두 층을 통째로 그라운드와 전원으로 채웁니다. 모든 신호선 바로 아래에 온전한 그라운드가 있고, 전원도 여기저기 선을 따로 끌 필요가 없습니다. 다음 강의에서 이 그라운드가 왜 그렇게 중요한지 설명합니다."
          : "2층 기판이 가장 저렴하며 대부분의 저속 회로에 충분합니다. 배선과 그라운드가 이 두 층에 몰리므로, 관례상 아랫층은 가능한 한 그라운드 한 면으로 남겨 둡니다."}
      </LabNote>
    </Lab>
  )
}
