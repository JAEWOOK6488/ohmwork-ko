import * as React from "react"
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Tex, fixed, formatSI, trace } from "@/lab"

/*
 * A made-up LDO for teaching, "OW1117-3.3". Its numbers are modelled on the
 * AMS1117 class of parts, but it is not a real product.
 */
const SPEC = {
  absVinMax: 15,
  absTjMax: 150,
  recVinMin: 4.75,
  recVinMax: 12,
  recIoutMax: 0.8,
  recTjMax: 125,
  vout: 3.3,
  /** Dropout at 100 mA and 800 mA: typical / maximum. Linear in between, flat outside. */
  dropout: { lowI: 0.1, highI: 0.8, typ: [1.0, 1.1], max: [1.15, 1.3] },
  iqTyp: 0.005,
  iqMax: 0.01,
  ilimMin: 0.9,
  ilimTyp: 1.2,
  thetaJA: 90,
}

type Basis = "max" | "typ"
type Status = "pass" | "warn" | "fail"

function dropoutAt(i: number, basis: Basis) {
  const { lowI, highI, typ, max } = SPEC.dropout
  const [a, b] = basis === "max" ? max : typ
  const t = Math.min(1, Math.max(0, (i - lowI) / (highI - lowI)))
  return a + (b - a) * t
}

function evaluate(vin: number, iout: number, ta: number, basis: Basis) {
  const vdo = dropoutAt(iout, basis)
  const iq = basis === "max" ? SPEC.iqMax : SPEC.iqTyp
  const headroom = vin - SPEC.vout - vdo
  const vout = Math.max(0, Math.min(SPEC.vout, vin - vdo))
  const p = Math.max(0, vin - vout) * iout + vin * iq
  const tj = ta + p * SPEC.thetaJA
  return { vdo, iq, headroom, vout, p, tj }
}

const ROW = "border-t first:border-t-0"

/** Three design conditions against a teaching datasheet: absolute maximum, recommended range, dropout, current and junction temperature. */
export function DatasheetCheckLab() {
  const [vin, setVin] = React.useState(5)
  const [iout, setIout] = React.useState(0.5)
  const [ta, setTa] = React.useState(40)
  const [basis, setBasis] = React.useState<Basis>("max")

  const r = evaluate(vin, iout, ta, basis)
  const worst = evaluate(vin, iout, ta, "max")

  const checks: { title: string; status: Status; detail: React.ReactNode }[] = [
    {
      title: "입력 전압 ≤ 절대 최대 정격 15 V",
      status: vin > SPEC.absVinMax ? "fail" : "pass",
      detail: vin > SPEC.absVinMax ? `입력 ${fixed(vin, 1)} V가 절대 최대 정격 15 V를 넘으면 칩이 즉시 손상될 수 있습니다.` : `입력 ${fixed(vin, 1)} V, 한계까지 여유 ${fixed(SPEC.absVinMax - vin, 1)} V。`,
    },
    {
      title: "입력 전압이 권장 범위 4.75–12 V 이내",
      status: vin < SPEC.recVinMin || vin > SPEC.recVinMax ? "warn" : "pass",
      detail:
        vin > SPEC.recVinMax
          ? "권장 범위를 벗어나면: 칩이 반드시 망가지는 것은 아니지만, 데이터시트는 각 사양을 보장하지 않습니다."
          : vin < SPEC.recVinMin
            ? "권장 하한 미만: 데이터시트는 출력이 3.3 V로 안정되는 것을 보장하지 않습니다."
            : "권장 범위 내에서는 전기적 특성표의 수치가 모두 유효합니다.",
    },
    {
      title: `드롭아웃 충분 여부 (${basis === "max" ? "최댓값" : "대표값"}）`,
      status: r.headroom >= 0 ? "pass" : "fail",
      detail:
        r.headroom >= 0
          ? `입력이 3.3 V보다 높음 ${fixed(vin - SPEC.vout, 2)} V，${basis === "max" ? "최악" : "전형"}드롭아웃 전압 ${fixed(r.vdo, 2)} V, 남은 ${fixed(r.headroom, 2)} V 여유.`
          : `최소 ${fixed(SPEC.vout + r.vdo, 2)} V 입력이어야 출력이 약 ${fixed(r.vout, 2)} V。`,
    },
    {
      title: "출력 전류 ≤ 권장 800 mA",
      status: iout >= SPEC.ilimMin ? "fail" : iout > SPEC.recIoutMax ? "warn" : "pass",
      detail:
        iout >= SPEC.ilimMin
          ? `${formatSI(iout, "A")} 전류 제한 최솟값 0.9 A에 도달: 일부 칩은 전류 제한이 걸려 출력 전압이 떨어집니다. 일반값 1.2 A로 설계하는 것은 운에 맡기는 것입니다.`
          : iout > SPEC.recIoutMax
            ? `${formatSI(iout, "A")} 권장 범위를 벗어났지만 전류 제한 최솟값 0.9 A에는 아직 도달하지 않음.`
            : `${formatSI(iout, "A")}, 권장 범위 내입니다.`,
    },
    {
      title: "접합 온도 ≤ 권장 125 °C",
      status: r.tj > SPEC.absTjMax ? "fail" : r.tj > SPEC.recTjMax ? "warn" : "pass",
      detail: (
        <>
          <Tex>{String.raw`T_J = ${fixed(ta, 0)}\,{}^{\circ}\mathrm{C} + ${fixed(r.p, 2)}\,\mathrm{W} \times 90\,{}^{\circ}\mathrm{C/W} \approx ${fixed(r.tj, 0)}\,{}^{\circ}\mathrm{C}`}</Tex>。
          {r.tj > SPEC.absTjMax ? "절대 최대 정격 150 °C 초과: 과열 보호가 작동하거나 심하면 손상될 수 있음." : r.tj > SPEC.recTjMax ? "권장 범위를 벗어나 수명이 짧아지고 한계에 매우 가까움." : `여유 ${fixed(SPEC.recTjMax - r.tj, 0)} °C。`}
        </>
      ),
    },
  ]

  const fails = checks.filter((c) => c.status === "fail").length
  const warns = checks.filter((c) => c.status === "warn").length
  const hidden = basis === "typ" && (worst.headroom < 0 || worst.tj > SPEC.recTjMax) && r.headroom >= 0 && r.tj <= SPEC.recTjMax
  const tone = fails ? "bad" : warns || hidden ? "warn" : "good"
  const note = hidden
    ? "일반값으로 계산하면 드롭아웃 전압과 접합 온도 모두 충분해 보입니다. 하지만 일반값은 보장되지 않습니다. “최댓값”으로 바꾸면 같은 조건에서도 부족합니다. 설계는 최악의 경우를 기준으로 해야 합니다."
    : fails
      ? `${fails} 항목 불합격${warns ? `，${warns} 항목 주의 필요` : ""}. 이 설계는 사용할 수 없습니다: 입력 전압을 낮추거나, 전류를 줄이거나, 더 적합한 레귤레이터로 바꾸세요.`
      : warns
        ? `치명적 결함은 없지만 ${warns} 항목이 권장 범위를 벗어났습니다. 데이터시트는 권장 범위 내에서만 성능을 보장하므로, 양산 전에 여유를 두어야 합니다.`
        : basis === "max"
          ? `최악의 경우로 계산해도 전 항목 통과${r.tj > SPEC.recTjMax - 10 ? `, 다만 접합 온도 여유가 ${fixed(SPEC.recTjMax - r.tj, 0)} °C뿐이라 여름철 케이스 안에서는 더 뜨거워짐` : ""}。`
          : "일반값으로 계산하면 전 항목 통과. “최댓값”으로 바꿔 한 번 더 확인하는 것이 좋습니다."

  return (
    <Lab
      title="데이터시트와 대조하여 설계 확인"
      hint="설계 조건을 드래그하면 아래 다섯 가지 검사가 실시간으로 갱신됩니다. 그다음 “어떤 값으로 설계할지”를 일반값으로 바꿔 비교해 보세요."
      onReset={() => {
        setVin(5)
        setIout(0.5)
        setTa(40)
        setBasis("max")
      }}
    >
      <LabStage>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-body font-semibold">OW1117-3.3 저드롭아웃 선형 레귤레이터</p>
          <p className="text-caption text-muted-foreground">교육용 가상 부품, 파라미터는 AMS1117 계열 칩을 본떠 만듦</p>
        </div>
        <div className="grid gap-4 text-small @xl:grid-cols-2">
          <SpecTable
            title="절대 최대 정격 (초과 시 손상 가능)"
            head={["파라미터", "최소", "최대"]}
            rows={[
              ["입력 전압 VIN", "", "15 V"],
              ["접합 온도 TJ", "", "150 °C"],
              ["보관 온도", "−65 °C", "150 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="권장 동작 조건"
            head={["파라미터", "최소", "최대"]}
            rows={[
              ["입력 전압 VIN", "4.75 V", "12 V"],
              ["출력 전류 IOUT", "0", "800 mA"],
              ["접합 온도 TJ", "−40 °C", "125 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="전기적 특성 (TJ = 25 °C)"
            head={["파라미터 (조건)", "최소", "전형", "최대"]}
            rows={[
              ["출력 전압 (10 mA)", "3.267 V", "3.300 V", "3.333 V"],
              ["드롭아웃 전압 (100 mA)", "", "1.00 V", "1.15 V"],
              ["드롭아웃 전압 (800 mA)", "", "1.10 V", "1.30 V"],
              ["정지 전류", "", "5 mA", "10 mA"],
              ["전류 제한", "0.9 A", "1.2 A", ""],
            ]}
            cols="minmax(0,1fr) auto auto auto"
          />
          <SpecTable title="열 특성" head={["파라미터 (조건)", "전형"]} rows={[["열저항 θJA (SOT-223, 표준 테스트 보드)", "90 °C/W"]]} cols="minmax(0,1fr) auto" />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="입력 전압 VIN" value={vin} onChange={setVin} min={3} max={18} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="부하 전류 IOUT" value={iout} onChange={setIout} min={0} max={1.2} step={0.01} unit="A" color={trace.current} />
        <SliderField label="주변 온도 TA" value={ta} onChange={setTa} min={-40} max={85} step={1} format={(v) => `${fixed(v, 0)} °C`} />
        <ControlField label="어떤 값으로 설계할지">
          <Segmented<Basis>
            aria-label="어떤 값으로 설계할지"
            size="sm"
            value={basis}
            onValueChange={setBasis}
            options={[
              { value: "max", label: "최댓값 (최악의 경우)" },
              { value: "typ", label: "대표값" },
            ]}
          />
        </ControlField>
      </LabControls>
      <ul aria-live="polite" className="px-4 py-1">
        {checks.map((c) => (
          <li key={c.title} className={cn("flex gap-2.5 py-2", ROW)}>
            <StatusIcon status={c.status} />
            <div className="min-w-0 text-small">
              <p className="font-medium">
                {c.title}
                <span className={cn("ml-2 text-caption font-medium", STATUS[c.status].text)}>{STATUS[c.status].label}</span>
              </p>
              <p className="text-muted-foreground">{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <LabReadouts>
        <Readout label="레귤레이터 발열 P" value={formatSI(r.p, "W")} color={trace.power} sub={<Tex>{String.raw`(V_{\mathrm{IN}} - V_{\mathrm{OUT}}) \times I_{\mathrm{OUT}} + V_{\mathrm{IN}} \times I_Q`}</Tex>} />
        <Readout label="접합 온도 TJ" value={`${fixed(r.tj, 0)} °C`} color={trace.power} />
        <Readout label="드롭아웃 전압 여유" value={`${fixed(r.headroom, 2)} V`} sub={`드롭아웃 전압 기준 ${fixed(r.vdo, 2)}V 계산`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}

const STATUS: Record<Status, { label: string; text: string }> = {
  pass: { label: "통과", text: "text-success" },
  warn: { label: "주의", text: "text-warning" },
  fail: { label: "불통과", text: "text-destructive" },
}

function StatusIcon({ status }: { status: Status }) {
  const cls = cn("mt-0.5 size-4 shrink-0", STATUS[status].text)
  if (status === "pass") return <CircleCheck aria-hidden className={cls} />
  if (status === "warn") return <TriangleAlert aria-hidden className={cls} />
  return <CircleX aria-hidden className={cls} />
}

/** One block of the datasheet: a title and a small table whose first column wraps. */
function SpecTable({ title, head, rows, cols }: { title: string; head: string[]; rows: string[][]; cols: string }) {
  return (
    <section className="min-w-0">
      <p className="mb-1 text-caption font-medium text-muted-foreground">{title}</p>
      <div className="grid gap-x-3 rounded-md border bg-background px-2.5 py-1" style={{ gridTemplateColumns: cols }}>
        {head.map((h, i) => (
          <span key={`h${i}`} className={cn("py-1 text-caption text-faint-foreground", i > 0 && "text-right")}>
            {h}
          </span>
        ))}
        {rows.flatMap((row, ri) =>
          row.map((cell, ci) => (
            <span key={`${ri}-${ci}`} className={cn("tabular border-t py-1", ci > 0 && "text-right whitespace-nowrap")}>
              {cell}
            </span>
          )),
        )}
      </div>
    </section>
  )
}
