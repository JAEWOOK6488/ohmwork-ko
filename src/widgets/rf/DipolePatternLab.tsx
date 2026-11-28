import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, TAU, fixed, trace } from "@/lab"

/**
 * Far field of a thin centre-fed dipole with a sinusoidal current, θ measured
 * from the wire: |cos(kL/2·cos θ) − cos(kL/2)| / sin θ, with kL/2 = π·L/λ.
 * On the axis (sin θ → 0) the limit is 0.
 */
function field(length: number, theta: number) {
  const s = Math.sin(theta)
  if (Math.abs(s) < 1e-6) return 0
  const a = Math.PI * length
  return Math.abs((Math.cos(a * Math.cos(theta)) - Math.cos(a)) / s)
}

/** Peak direction, −3 dB width of the main lobe, and directivity by integrating the pattern over the sphere. */
function analyse(length: number) {
  const n = 1440
  const step = Math.PI / n
  let max = 0
  let peak = Math.PI / 2
  let integral = 0
  for (let i = 0; i <= n; i++) {
    const theta = i * step
    const f = field(length, theta)
    // the pattern is mirror-symmetric about 90°, so look for the peak in the first half only
    if (i <= n / 2 && f > max + 1e-9) {
      max = f
      peak = theta
    }
    integral += (i === 0 || i === n ? 0.5 : 1) * f * f * Math.sin(theta) * step
  }
  const half = max * Math.SQRT1_2
  let lo = peak
  let hi = peak
  while (lo > 0 && field(length, lo) >= half) lo -= step
  while (hi < Math.PI && field(length, hi) >= half) hi += step
  const directivity = integral > 0 ? (2 * max * max) / integral : 1
  return { max: max || 1, peakDeg: (peak * 180) / Math.PI, widthDeg: ((hi - lo) * 180) / Math.PI, dbi: 10 * Math.log10(directivity) }
}

const PRESETS = [0.5, 1, 1.25, 1.5]

/* polar plot: 280 × 264, centre (140, 134), radius 100. The antenna lies along the horizontal axis. */
const CX = 140
const CY = 134
const R = 100
/* current plot: 270 × 128, antenna on y = 66, one wavelength = 160 px. */
const AX = 135
const AY = 66
const PX_PER_WAVELENGTH = 160

/** A dipole of adjustable length: the standing wave of current on it, and the radiation pattern that current produces. */
export function DipolePatternLab() {
  const [length, setLength] = React.useState(0.5)
  const { max, peakDeg, widthDeg, dbi } = React.useMemo(() => analyse(length), [length])
  const broadside = peakDeg > 89.5
  const peakText = Math.round(peakDeg)

  // radiation pattern, one point per degree all the way round
  let pattern = ""
  for (let deg = 0; deg <= 360; deg++) {
    const theta = (deg * Math.PI) / 180
    const r = (R * field(length, theta)) / max
    pattern += `${deg ? "L" : "M"}${(CX + r * Math.cos(theta)).toFixed(1)} ${(CY - r * Math.sin(theta)).toFixed(1)}`
  }
  pattern += "Z"
  const peaks = broadside ? [90, 270] : [peakDeg, 180 - peakDeg, 180 + peakDeg, 360 - peakDeg]

  // current along the wire: sin(k·(L/2 − |z|)), normalised to its largest value
  const half = length / 2
  const currentMax = length >= 0.5 ? 1 : Math.sin(Math.PI * length)
  let current = ""
  const steps = 120
  for (let i = 0; i <= steps; i++) {
    const z = -half + (length * i) / steps
    const amp = Math.sin(TAU * (half - Math.abs(z))) / currentMax
    current += `${i ? "L" : "M"}${(AX + z * PX_PER_WAVELENGTH).toFixed(1)} ${(AY - 36 * amp).toFixed(1)}`
  }
  const armPx = half * PX_PER_WAVELENGTH

  let note: { tone: "neutral" | "good" | "warn"; text: string }
  if (!broadside) note = { tone: "warn", text: `주엽이 갈라졌습니다: 안테나에서 방향이 반대인 몇 구간의 전류가 수직 방향에서 서로 상쇄되어, 가장 강한 방향이 ${peakText}° 및 ${180 - peakText}°로 기울었습니다. 안테나는 길수록 좋은 것이 아닙니다.` }
  else if (length > 1.02) note = { tone: "neutral", text: "한 파장을 넘으면: 안테나에 방향이 반대인 전류가 나타나고(곡선이 아래로 넘어가는 부분), 방향도에 부엽이 생깁니다. 1.25λ 부근에서 수직 방향 이득이 가장 높아 약 5.2 dBi이며, 이보다 더 길어지면 주엽이 갈라집니다." }
  else if (length >= 0.6) note = { tone: "neutral", text: "안테나를 길게 하면 주엽이 납작하고 좁아지며 이득이 높아집니다. 하지만 한 파장에 가까워지면 급전점이 정확히 전류의 0점에 놓여 임피던스가 천 옴이 넘어, 50 Ω 선에 직접 연결하기 어렵습니다." }
  else if (length > 0.4) note = { tone: "good", text: "반파 다이폴: 전류는 가운데에서 최대, 양 끝에서 0이며, 급전점 임피던스는 약 73 Ω이라 정합이 쉽습니다. 안테나에 수직인 방향이 가장 강하고, 안테나를 따라가는 방향으로는 아무것도 수신되지 않습니다." }
  else note = { tone: "warn", text: "반파보다 훨씬 짧은 「전기적으로 작은 안테나」: 방향도는 거의 그대로이고, 이상적인 이득도 영점 몇 dB 정도만 낮아집니다. 대가는 다른 데서 나타납니다. 복사 저항이 몇 Ω에서 십수 Ω에 불과하고 큰 용량 리액턴스가 직렬로 연결되어 정합이 어렵고 대역폭이 좁으며, 손실이 전력의 대부분을 잡아먹습니다." }

  return (
    <Lab title="다이폴의 전류와 방향도" hint="안테나 길이를 끌어서 바꿔 보세요: 위 그림은 도선 위의 전류 정상파, 아래 그림은 각 방향으로 복사되는 세기입니다." onReset={() => setLength(0.5)}>
      <LabStage>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          <figure>
            <Schematic width={270} height={128} label={`길이 ${fixed(length, 2)} 파장 다이폴 위의 전류 분포`}>
              <Label x={AX} y={14} size={12} muted>
                급전점
              </Label>
              <path d={`${current}L${(AX + armPx).toFixed(1)} ${AY}L${(AX - armPx).toFixed(1)} ${AY}Z`} fill={trace.current} opacity={0.12} stroke="none" />
              <path d={current} stroke={trace.current} strokeWidth={2} />
              <path d={`M${(AX - armPx).toFixed(1)} ${AY}H${AX - 3}M${AX + 3} ${AY}H${(AX + armPx).toFixed(1)}`} strokeWidth={3} strokeLinecap="butt" />
              <path d={`M${(AX - armPx).toFixed(1)} 110H${(AX + armPx).toFixed(1)}M${(AX - armPx).toFixed(1)} 106V114M${(AX + armPx).toFixed(1)} 106V114`} stroke="var(--muted-foreground)" strokeWidth={1.25} />
              <Label x={AX} y={125} size={12} muted>
                L = {fixed(length, 2)} λ
              </Label>
            </Schematic>
            <figcaption className="mt-1 max-w-[270px] text-center text-caption text-muted-foreground">전류 분포. 아래로 넘어간 부분은 전류 방향이 반대입니다.</figcaption>
          </figure>
          <figure>
            <Schematic width={280} height={264} label={`길이 ${fixed(length, 2)} 파장 다이폴의 방향도. 가장 강한 방향은 안테나와 이루는 각이 ${peakText} 도`}>
              <g stroke="var(--border)" strokeWidth={1}>
                {[0, 30, 60, 90, 120, 150].map((deg) => {
                  const dx = R * Math.cos((deg * Math.PI) / 180)
                  const dy = R * Math.sin((deg * Math.PI) / 180)
                  return <line key={deg} x1={(CX - dx).toFixed(1)} y1={(CY + dy).toFixed(1)} x2={(CX + dx).toFixed(1)} y2={(CY - dy).toFixed(1)} />
                })}
                <circle cx={CX} cy={CY} r={25} />
                <circle cx={CX} cy={CY} r={50} />
                <circle cx={CX} cy={CY} r={75} />
              </g>
              <circle cx={CX} cy={CY} r={R} stroke="var(--input)" strokeWidth={1} />
              <circle cx={CX} cy={CY} r={R * Math.SQRT1_2} stroke="var(--muted-foreground)" strokeWidth={1} strokeDasharray="3 4" />
              <path d={pattern} fill={trace.voltage} fillOpacity={0.12} stroke={trace.voltage} strokeWidth={2} />
              <path d={`M${CX - 14} ${CY}H${CX - 3}M${CX + 3} ${CY}H${CX + 14}`} strokeWidth={3} strokeLinecap="butt" />
              {peaks.map((deg) => (
                <circle key={deg} cx={(CX + R * Math.cos((deg * Math.PI) / 180)).toFixed(1)} cy={(CY - R * Math.sin((deg * Math.PI) / 180)).toFixed(1)} r={4} fill={trace.voltage} stroke="var(--sunken)" strokeWidth={1.5} />
              ))}
              <Label x={CX} y={21} size={12} muted>
                90°(안테나에 수직)
              </Label>
              <Label x={CX} y={254} size={12} muted>
                90°
              </Label>
              <Label x={CX + R + 6} y={CY + 4} anchor="start" size={12} muted>
                0°
              </Label>
              <Label x={CX - R - 6} y={CY + 4} anchor="end" size={12} muted>
                180°
              </Label>
            </Schematic>
            <figcaption className="mt-1 max-w-[280px] text-center text-caption text-muted-foreground">방향도: 중심에서 멀수록 그 방향의 복사가 강합니다. 점선 원은 반전력점(−3 dB)입니다.</figcaption>
          </figure>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="안테나 전체 길이 L" value={length} onChange={setLength} min={0.1} max={1.5} step={0.01} format={(v) => `${fixed(v, 2)} λ`} />
        <ControlField label="흔한 길이">
          {PRESETS.map((v) => (
            <Button key={v} size="sm" aria-pressed={length === v} className={length === v ? "border-foreground" : undefined} onClick={() => setLength(v)}>
              {v} λ
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="가장 강한 방향(안테나와의 사이각)" value={broadside ? "90°" : `${peakText}° 및 ${180 - peakText}°`} color={trace.voltage} sub={broadside ? "안테나에 수직" : "수직 방향에서 벗어남"} />
        <Readout label="주엽 폭（−3 dB）" value={`${fixed(widthDeg, 0)}°`} />
        <Readout label="이득（이상적, 무손실）" value={`${fixed(dbi, 2)} dBi`} sub={Math.abs(length - 0.5) < 0.005 ? "반파장 다이폴의 표준값" : undefined} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
