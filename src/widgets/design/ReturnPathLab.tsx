import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, SwitchField, Wire, formatSI, percent, trace, type Pt } from "@/lab"

/*
 * Where does the return current flow in a ground plane? A qualitative sketch,
 * not a field solver. The share that hugs the trace follows the usual
 * "inductive part of an impedance" curve,
 *
 *   s = x / √(1 + x²),   x = f / f_c,   f_c ≈ 30 kHz
 *
 * so the plane is resistive (straight-line return) at 1 kHz and inductive
 * (return under the trace) by 1 MHz, which is the order of magnitude seen on
 * real boards.
 *
 * Canvas 320 × 220, top view:
 *   plane 10..310 × 10..210
 *   driver A box 48..72 × 158..182 (centre 60, 170); receiver B box 248..272 × 158..182 (centre 260, 170)
 *   signal trace (top layer): (60, 158) → (60, 60) → (260, 60) → (260, 158)
 *   low-frequency return: seven arcs from B to A, bulging to y = 170 ± 10, ± 20, ± 30 at mid-span (140..200)
 *   high-frequency return: the trace's path backwards, drawn as a 12 px band under it
 *   slot in the plane: x 156..164, y 10..106; the band then dips around its end through (160, 124)
 */
const FC = 30e3
const PLANE = catVar("amber", true)

const ARCS = [-3, -2, -1, 0, 1, 2, 3].map((k) => ({
  k,
  // quadratic Bézier from B (260, 170) to A (60, 170), control point (160, 170 + 20k)
  points: Array.from({ length: 21 }, (_, n): Pt => {
    const t = n / 20
    return [260 - 200 * t, 170 + 40 * k * t * (1 - t)]
  }),
}))

const UNDER_TRACE = "M260 158V60H60V158"
const AROUND_SLOT = "M260 158V60H208L172 112L160 124L148 112L112 60H60V158"
const EXTRA_LOOP = "M208 60L172 112L160 124L148 112L112 60Z"

/** Return current in a ground plane: spread out at low frequency, under the trace at high frequency, forced around a slot. */
export function ReturnPathLab() {
  const [f, setF] = React.useState(1000)
  const [slot, setSlot] = React.useState(false)

  const x = f / FC
  const s = x / Math.sqrt(1 + x * x)
  const direct = 1 - s

  const where = s < 0.2 ? "퍼져서 직선으로 흐름" : s < 0.8 ? "두 경로 모두 있음" : slot ? "슬롯 때문에 우회를 강요받음" : "신호선 바로 아래에 붙어서"
  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (s < 0.2) {
    note = `${formatSI(f, "Hz")} 은 저주파로 계산합니다. 이 주파수에서는 그라운드 플레인이 하나의 큰 저항처럼 작용해, 복귀 전류는 퍼져서 A와 B 사이의 가장 짧은 직선을 따라 돌아갑니다.${slot ? "이 슬롯은 직선 경로를 막지 않으므로 거의 영향이 없습니다." : ""}`
  } else if (s < 0.8) {
    tone = slot ? "warn" : "neutral"
    note = `전이 영역: 일부 전류는 아직 직선으로 흐르고, 나머지는 이미 신호선 아래로 몰리고 있습니다. 주파수가 높을수록 인덕턴스가 지배하는 성분이 커집니다.${slot ? "신호선 아래로 몰리는 부분은 슬롯에 가로막힙니다." : ""}`
  } else if (!slot) {
    tone = "good"
    note = `${formatSI(f, "Hz")} 은 고주파로 계산합니다. 전류는 인덕턴스가 가장 작은 경로, 즉 루프 면적이 가장 작은 경로를 택합니다. 복귀 전류는 신호선 바로 아래에 붙어 그림자처럼 따라갑니다.`
  } else {
    tone = "bad"
    note = "고주파 복귀 전류는 슬롯을 넘지 못하고 슬롯 끝까지 돌아갔다가 다시 꺾여 와야 합니다. 이렇게 늘어난 고리가 루프 안테나 역할을 해서, 바깥으로 복사하고 외부 간섭도 끌어들입니다. 같이 우회하는 인접 신호끼리도 상호 간섭(크로스토크)이 생깁니다. 고속 신호선은 그라운드 플레인의 슬롯이나 분할을 가로지르지 않도록 하세요."
  }

  return (
    <Lab
      title="복귀 전류가 흐르는 경로"
      hint="주파수를 움직여 보며 그라운드 플레인의 복귀 전류가 '퍼져서 직선으로 흐름'에서 '신호선을 따라 붙어 흐름'으로 바뀌는 모습을 확인하고, 그다음 그라운드 플레인에 슬롯을 하나 뚫어 보세요. 정성적 도식이며 전자기장 시뮬레이션이 아닙니다."
      onReset={() => {
        setF(1000)
        setSlot(false)
      }}
    >
      <LabStage>
        <Schematic width={320} height={220} label="평면도: 신호선은 상단 층에서 A에서 B까지 한 번 꺾여 이어지고, 복귀 전류는 아래 그라운드 플레인을 따라 B에서 A로 되돌아갑니다">
          <rect x={10} y={10} width={300} height={200} rx={6} fill={PLANE} stroke="var(--border)" />
          {/* low-frequency return: fans out around the straight line from B back to A */}
          {direct > 0.02 &&
            ARCS.map((a) => {
              const weight = 1 - 0.18 * Math.abs(a.k)
              return (
                <g key={a.k} opacity={0.2 + 0.8 * direct * weight}>
                  <Wire points={a.points} current={direct * weight} scale={1} color={trace.current} width={1.5} />
                </g>
              )
            })}
          {/* high-frequency return: a band in the plane right under the trace */}
          {s > 0.02 && slot && <path d={EXTRA_LOOP} fill="var(--destructive)" opacity={0.18 * s} stroke="none" />}
          {s > 0.02 && <path d={slot ? AROUND_SLOT : UNDER_TRACE} stroke={trace.current} strokeWidth={12} opacity={0.12 + 0.48 * s} />}
          {slot && <rect x={156} y={10} width={8} height={96} fill="var(--sunken)" stroke="var(--muted-foreground)" strokeWidth={1} />}
          {/* the signal trace on the top layer, current flowing A → B */}
          <Wire points={[[60, 158], [60, 60], [260, 60], [260, 158]]} current={1} scale={1} width={2.5} />
          <rect x={48} y={158} width={24} height={24} rx={3} fill="var(--background)" />
          <rect x={248} y={158} width={24} height={24} rx={3} fill="var(--background)" />
          <Label x={60} y={174.5} weight={600}>
            A
          </Label>
          <Label x={260} y={174.5} weight={600}>
            B
          </Label>
          <Label x={42} y={174.5} anchor="end" muted>
            구동
          </Label>
          <Label x={278} y={174.5} anchor="start" muted>
            수신
          </Label>
          <Label x={105} y={50}>
            신호선 (상단 층)
          </Label>
          <Label x={302} y={30} anchor="end" muted>
            그라운드 플레인 (전체 동박 층)
          </Label>
          {slot && (
            <Label x={170} y={46} anchor="start" muted>
              슬롯
            </Label>
          )}
          {slot && s > 0.5 && (
            <Label x={132} y={122} anchor="end" color="var(--destructive)">
              루프 확대
            </Label>
          )}
        </Schematic>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 bg-foreground" />
            신호선의 전류 (가는 방향)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-4 rounded-full opacity-60" style={{ background: trace.current }} />
            그라운드 평면을 따라 흐르는 복귀 전류(회)
          </span>
        </p>
      </LabStage>
      <LabControls>
        <SliderField label="신호 주파수" value={f} onChange={setF} min={100} max={1e8} log unit="Hz" />
        <SwitchField label="그라운드 평면에 슬롯 뚫기" hint="슬롯이 신호선 바로 아래를 가로지른다" checked={slot} onChange={setSlot} />
      </LabControls>
      <LabReadouts>
        <Readout label="신호 주파수" value={formatSI(f, "Hz")} />
        <Readout label="신호선 바로 아래로 되돌아오는 복귀 전류의 비율(개략도)" value={percent(s)} color={trace.current} />
        <Readout label="복귀 전류는 어떻게 흐르나" value={where} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
