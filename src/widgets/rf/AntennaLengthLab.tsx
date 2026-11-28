import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, Tex, formatSI, trace } from "@/lab"
import { C0, formatLength } from "./kit"

/** A real wire resonates a little short of the free-space figure (end effect, finite thickness). */
const SHORTENING = 0.95

const PRESETS = [
  { label: "433 MHz", f: 433.92e6 },
  { label: "868 MHz", f: 868e6 },
  { label: "2.45 GHz", f: 2.45e9 },
  { label: "5.8 GHz", f: 5.8e9 },
]

/** Frequency → how long to cut a half-wave dipole and a quarter-wave monopole. */
export function AntennaLengthLab() {
  const [f, setF] = React.useState(433.92e6)
  const wavelength = C0 / f
  const dipole = (wavelength / 2) * SHORTENING
  const monopole = (wavelength / 4) * SHORTENING

  const where =
    monopole > 0.3
      ? `모노폴은 ${formatLength(monopole)}, 휴대 기기에는 들어가지 않아 보통 코일로 감거나 인덕터를 넣어 줄이며, 그 대가는 효율과 대역폭 저하입니다.`
      : monopole > 0.03
        ? `모노폴 ${formatLength(monopole)}: 외장형 휩 안테나나 스프링 안테나로 만들면 적합합니다.`
        : `모노폴은 ${formatLength(monopole)}: PCB에 직접 패턴으로 그리거나 세라믹 안테나 한 개를 사용할 수 있습니다.`

  return (
    <Lab title="안테나 길이 계산" hint="주파수를 하나 선택하고, 반파 다이폴과 4분의 1파장 모노폴 각각의 길이를 확인하세요." onReset={() => setF(433.92e6)}>
      <LabStage>
        {/*
          300 × 170. Dipole on x = 70: arms 24…78 and 86…140, fed in the gap.
          Monopole on x = 200: 78…136 above a ground plane at y = 140.
        */}
        <Schematic width={300} height={170} label={`반파 다이폴 전체 길이 ${formatLength(dipole)}, 4분의 1파장 모노폴 길이 ${formatLength(monopole)}`}>
          <Label x={70} y={14}>
            반파 다이폴
          </Label>
          <path d="M70 24V78M70 86V140" strokeWidth={3} strokeLinecap="butt" />
          <path d="M70 78H48M70 86H48" />
          <Label x={43} y={86.5} anchor="end" size={12} muted>
            급전선
          </Label>
          <path d="M94 24V140M90 24H98M90 140H98" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={102} y={79} anchor="start" size={12} muted>
            전체 길이
          </Label>
          <Label x={102} y={95} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(dipole)}
          </Label>

          <Label x={200} y={14}>
            λ/4 모노폴
          </Label>
          <path d="M200 78V136" strokeWidth={3} strokeLinecap="butt" />
          <path d="M165 140H235" />
          <path d="M171 140L165 148M183 140L177 148M195 140L189 148M207 140L201 148M219 140L213 148M231 140L225 148" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <path d="M221 78V136M217 78H225M217 136H225" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={229} y={111.5} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(monopole)}
          </Label>
          <Label x={200} y={164} size={12} muted>
            접지면(나머지 절반 대체)
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="동작 주파수" value={f} onChange={setF} min={50e6} max={6e9} log format={(v) => formatSI(v, "Hz", 5)} />
        <ControlField label="자주 쓰는 주파수">
          {PRESETS.map((p) => (
            <Button key={p.label} size="sm" aria-pressed={f === p.f} className={f === p.f ? "border-foreground" : undefined} onClick={() => setF(p.f)}>
              {p.label}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="파장 λ" value={formatLength(wavelength)} />
        <Readout label="반파 다이폴 전체 길이" value={formatLength(dipole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/2`}</Tex>} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> 모노폴</>} value={formatLength(monopole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/4`}</Tex>} />
      </LabReadouts>
      <LabNote>{where}이는 공기 중에 있는 가느다란 도선의 길이입니다. 회로 기판에 그리거나 플라스틱 케이스에 넣으면 이보다 조금 더 짧아지므로, 최종적으로는 실측값을 기준으로 하세요.</LabNote>
    </Lab>
  )
}
