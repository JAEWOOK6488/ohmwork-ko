import * as React from "react"
import { ArrowDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, SwitchField, glow } from "@/lab"

const SEGMENTS = ["a", "b", "c", "d", "e", "f", "g"] as const

/** Which segments light for 0–F. Bit 0 is segment a … bit 6 is segment g (the usual "gfedcba" code). */
const CODES = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71]
const GLYPHS = "0123456789AbCdEF"

const LIT = glow.red

const hex2 = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`

// The digit on a 140 × 196 canvas: bars a / g / d at y = 34 / 98 / 162, columns f, e at x = 40 and b, c at x = 100.
const horizontal = (cx: number, cy: number) => `${cx - 28},${cy} ${cx - 21},${cy - 7} ${cx + 21},${cy - 7} ${cx + 28},${cy} ${cx + 21},${cy + 7} ${cx - 21},${cy + 7}`
const vertical = (cx: number, cy: number) => `${cx},${cy - 30} ${cx + 7},${cy - 23} ${cx + 7},${cy + 23} ${cx},${cy + 30} ${cx - 7},${cy + 23} ${cx - 7},${cy - 23}`
const SHAPES: Record<(typeof SEGMENTS)[number], { points: string; label: [number, number] }> = {
  a: { points: horizontal(70, 34), label: [70, 19] },
  b: { points: vertical(100, 66), label: [118, 70.5] },
  c: { points: vertical(100, 130), label: [118, 134.5] },
  d: { points: horizontal(70, 162), label: [70, 185] },
  e: { points: vertical(40, 130), label: [22, 134.5] },
  f: { points: vertical(40, 66), label: [22, 70.5] },
  g: { points: horizontal(70, 98), label: [70, 85] },
}

/** Four input bits → the seven segment lines → a digit that shows 0–F. */
export function SevenSegLab() {
  const [value, setValue] = React.useState(10)
  const [anode, setAnode] = React.useState(false)
  const code = CODES[value]
  const lit = SEGMENTS.map((_, i) => ((code >> i) & 1) === 1)
  // a common-anode display lights a segment when its line is pulled low
  const level = (on: boolean) => (on !== anode ? 1 : 0)
  const wireCode = anode ? ~code & 0x7f : code
  const litNames = SEGMENTS.filter((_, i) => lit[i]).join(" ")
  const glyph = GLYPHS[value]
  return (
    <Lab
      title="7세그먼트 디코더"
      hint="입력 비트 4개를 찍거나 슬라이더를 0에서 15까지 끌어보세요. 디코더가 a–g 일곱 세그먼트 중 어느 것을 켤지 결정합니다."
      onReset={() => {
        setValue(10)
        setAnode(false)
      }}
    >
      <LabStage>
        <div className="grid items-center justify-center justify-items-center gap-x-10 gap-y-4 @xl:grid-cols-[auto_auto]">
          <div className="flex flex-col items-center gap-2">
            <p className="text-caption text-muted-foreground">4비트 이진 입력</p>
            <div className="flex gap-1.5">
              {[3, 2, 1, 0].map((i) => {
                const on = ((value >> i) & 1) === 1
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`입력 비트 D${i}(자리 가중치 ${2 ** i}), 현재 ${on ? 1 : 0}, 클릭하여 뒤집기`}
                      onClick={() => setValue((v) => v ^ (1 << i))}
                      className={cn(
                        "tabular size-9 rounded-md border text-body font-semibold transition-colors duration-(--duration-fast)",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-muted-foreground hover:bg-accent",
                      )}
                    >
                      {on ? 1 : 0}
                    </button>
                    <span className="tabular text-caption text-faint-foreground">D{i}</span>
                  </div>
                )
              })}
            </div>
            <ArrowDown aria-hidden className="size-4 text-faint-foreground" />
            <p className="text-caption text-muted-foreground">디코더의 7개 출력선{anode ? "(LOW에서 켜짐)" : "(HIGH에서 켜짐)"}</p>
            <div className="flex gap-1">
              {SEGMENTS.map((name, i) => (
                <div key={name} className="flex flex-col items-center gap-0.5">
                  <span
                    className={cn("tabular grid size-7 place-items-center rounded-sm border bg-background text-small font-semibold", !lit[i] && "border-input text-faint-foreground")}
                    style={lit[i] ? { borderColor: LIT, color: LIT } : undefined}
                  >
                    {level(lit[i])}
                  </span>
                  <span className="text-caption text-faint-foreground">{name}</span>
                </div>
              ))}
            </div>
          </div>
          <Schematic width={140} height={196} label={`7세그먼트 디스플레이, 표시 ${glyph}, 켜진 세그먼트:${litNames}`}>
            {SEGMENTS.map((name, i) => (
              <g key={name}>
                <polygon points={SHAPES[name].points} fill={lit[i] ? LIT : "var(--input)"} fillOpacity={lit[i] ? 1 : 0.55} stroke="none" />
                <Label x={SHAPES[name].label[0]} y={SHAPES[name].label[1]} muted={!lit[i]} weight={lit[i] ? 600 : 400}>
                  {name}
                </Label>
              </g>
            ))}
          </Schematic>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="입력된 수" value={value} onChange={(v) => setValue(Math.round(v))} min={0} max={15} step={1} format={(v) => `${v}（${bin4(v)}）`} />
        <SwitchField label="공통 양극 디스플레이로 변경" checked={anode} onChange={setAnode} hint="공통단을 전원에 연결하면, 출력이 LOW인 세그먼트가 켜짐" />
      </LabControls>
      <LabReadouts>
        <Readout label="이진수" value={bin4(value)} />
        <Readout label="16진수" value={`0x${glyph.toUpperCase()}`} />
        <Readout label="디스플레이 표시" value={glyph} color={LIT} />
        <Readout label="세그먼트 코드 (gfedcba)" value={hex2(wireCode)} sub={wireCode.toString(2).padStart(7, "0")} />
      </LabReadouts>
      <LabNote>
        입력 {bin4(value)}(십진수 {value}): 켜지는 세그먼트 {litNames} 는 {lit.filter(Boolean).length} 개, 표시 「{glyph}」。
        {value === 11 || value === 13 ? "7세그먼트로는 대문자 B와 D를 표현할 수 없어(8, 0과 똑같이 보임) 소문자 b, d를 사용한다." : ""}
        {anode ? "공통 양극 방식에서는 출력을 모두 반전한다: 켜야 할 세그먼트는 출력 0." : ""}
      </LabNote>
    </Lab>
  )
}

function bin4(n: number) {
  return n.toString(2).padStart(4, "0")
}
