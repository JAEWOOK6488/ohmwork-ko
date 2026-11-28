import * as React from "react"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, Tex, formatSI, tex } from "@/lab"

/* A chip resistor seen from above: black body, white print, tinned end caps. Real-part colours, so they are data. */
const CHIP = {
  body: "#232323", // design-allow: 贴片电阻本体的实物颜色
  mark: "#f2f2f2", // design-allow: 贴片电阻丝印的实物颜色
  cap: "#c4c7ca", // design-allow: 贴片电阻焊端的实物颜色
}

const PRESETS = ["103", "472", "100", "4R7", "1002", "000"]

type Parsed = { ok: true; value: number; style: string; tolerance: string; explain: React.ReactNode; caution?: boolean } | { ok: false; explain: string }

/** Decode a chip-resistor marking: three or four digits, or an R standing in for the decimal point. Never returns NaN. */
function parseSmd(raw: string): Parsed {
  const s = raw.trim().toUpperCase()
  const jumper: Parsed = { ok: true, value: 0, style: "0 Ω 점퍼", tolerance: "—", explain: "유효숫자는 0: 이것은 0 Ω 저항으로, 점퍼선처럼 사용하여 배선을 건너뛰거나 옵션을 미리 확보하는 데 씁니다." }
  if (/^0{1,4}$/.test(s)) return jumper

  const withR = /^(\d*)R(\d*)$/.exec(s)
  if (withR && (s.length === 3 || s.length === 4)) {
    const value = Number(`${withR[1] || "0"}.${withR[2] || "0"}`)
    if (value === 0) return jumper
    return {
      ok: true,
      value,
      style: "R이 소수점",
      tolerance: s.length === 3 ? "보통 ±5%" : "보통 ±1%",
      explain: `R이 소수점 자리에 놓입니다: ${s} 로 읽고, 값은 ${withR[1] || "0"}.${withR[2] || "0"} Ω입니다. 소수점이 있는 작은 저항값은 “0을 덧붙이는” 방식으로 나타낼 수 없어서 이렇게 씁니다.`,
    }
  }

  if (/^\d{3,4}$/.test(s)) {
    const nSig = s.length - 1
    const sig = Number(s.slice(0, nSig))
    const zeros = Number(s[nSig])
    if (sig === 0) return jumper
    const value = sig * 10 ** zeros
    const head = `앞${nSig === 2 ? "두" : "세 "}자리 ${s.slice(0, nSig)} 는 유효 숫자이고, 마지막 자리 ${zeros} `
    return {
      ok: true,
      value,
      style: nSig === 2 ? "세 자리 숫자" : "네 자리 숫자",
      tolerance: nSig === 2 ? "보통 ±5%" : "보통 ±1%",
      caution: zeros === 0,
      explain:
        zeros === 0
          ? `${head}뒤에 0을 하나도 붙이지 않음을 나타냄:${s} 은 ${formatSI(value, "Ω")}，이 아니라 ${s} Ω입니다. 가장 잘못 읽기 쉬운 경우입니다.`
          : (
              <>
                {head}뒤에 더 {zeros} 개의 0을 붙임:<Tex>{String.raw`${sig} \times 10^{${zeros}}\,\Omega = ${tex.si(value, "Ω")}`}</Tex>。
              </>
            ),
    }
  }

  return { ok: false, explain: "이 실크스크린 표기를 인식하지 못합니다. 여기서는 세 자리 또는 네 자리 숫자와, R을 소수점으로 쓰는 표기(예: 103, 1002, 4R7)를 지원합니다." }
}

/** Type a chip-resistor marking (103, 4R7, 1002 …) and see the value it stands for. */
export function SmdCodeLab() {
  const [text, setText] = React.useState("103")
  const parsed = parseSmd(text)
  const shown = text.trim().toUpperCase().slice(0, 4) || "?"
  return (
    <Lab title="칩 저항 실크스크린 판독기" hint="저항에 인쇄된 세 자리 또는 네 자리 코드를 입력하거나, 아래 예시를 클릭하세요." onReset={() => setText("103")}>
      <LabStage>
        <Schematic width={300} height={112} label={`칩 저항 한 개에 인쇄된 ${shown}`}>
          <rect x={78} y={24} width={144} height={60} rx={3} fill={CHIP.cap} />
          <rect x={102} y={24} width={96} height={60} fill={CHIP.body} />
          <Label x={150} y={64} size={28} weight={600} color={CHIP.mark}>
            {shown}
          </Label>
          <Label x={150} y={104} muted>
            0603 패키지의 실물 크기는 1.6 mm × 0.8 mm에 불과합니다.
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <ControlField label="실크스크린">
          <Input className="w-28" value={text} maxLength={4} onChange={(e) => setText(e.target.value.slice(0, 4))} aria-label="칩 저항의 실크스크린" spellCheck={false} autoComplete="off" />
        </ControlField>
        <ControlField label="이것들을 시도해 보세요">
          {PRESETS.map((code) => (
            <Button key={code} size="sm" className="tabular" aria-label={`입력 ${code}`} onClick={() => setText(code)}>
              {code}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="저항값" value={parsed.ok ? formatSI(parsed.value, "Ω") : "—"} />
        <Readout label="표기법" value={parsed.ok ? parsed.style : "—"} />
        <Readout label="정밀도" value={parsed.ok ? parsed.tolerance : "—"} />
      </LabReadouts>
      <LabNote tone={!parsed.ok || parsed.caution ? "warn" : "neutral"}>{parsed.explain}</LabNote>
    </Lab>
  )
}
