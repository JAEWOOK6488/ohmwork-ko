import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Readout, Segmented, SliderField, TAU, Tex, fixed, formatSI, percent, trace, usePlayback, useTime } from "@/lab"
import { Canvas, formatDb } from "./kit"

const Z0 = 50

type Signal = "pulse" | "cw"

/* Pulse animation, in units of "line lengths travelled by the pulse centre". */
const LEAD = 0.2 // the pulse starts this far before the line and exits this far past it
const PULSE_WIDTH = 0.06
const CYCLE = 2 + 2 * LEAD + 0.3
const SPEED = 0.55 // line lengths per second
const START = LEAD + 0.5 // first frame: pulse in the middle of the line, so a paused widget still shows something
/* Continuous wave: two wavelengths fit on the line. */
const BETA = 2 * TAU

const pulse = (x: number) => Math.exp(-((x / PULSE_WIDTH) ** 2))

const formatLoad = (z: number) => (z === 0 ? "0 Ω (단락)" : Number.isFinite(z) ? formatSI(z, "Ω") : "∞ (개방)")

/**
 * A 50 Ω line into an adjustable load. Γ = (ZL − Z0) / (ZL + Z0) sets how much
 * of the incident wave comes back and with which sign; the source is matched,
 * so what returns is absorbed there.
 */
export function ReflectionLab() {
  const [zl, setZl] = React.useState(150)
  const [signal, setSignal] = React.useState<Signal>("pulse")
  const playback = usePlayback()
  const t = useTime(playback.playing)

  const gamma = zl === 0 ? -1 : Number.isFinite(zl) ? (zl - Z0) / (zl + Z0) : 1
  const mag = Math.abs(gamma)
  const vswr = mag >= 1 ? Infinity : (1 + mag) / (1 - mag)
  const returnLoss = mag === 0 ? Infinity : 20 * Math.log10(1 / mag)
  const reflected = mag * mag
  const gammaText = gamma === 0 ? "0" : `${gamma > 0 ? "+" : "−"}${fixed(mag, 2)}`

  // voltage along the line, u = 0 at the source and 1 at the load
  const travelled = (START + t * SPEED) % CYCLE
  const incidentAt = travelled - LEAD
  const voltage = (u: number) =>
    signal === "pulse"
      ? pulse(u - incidentAt) + gamma * pulse(u - (2 - incidentAt))
      : Math.cos(TAU * 0.5 * t - BETA * u) + gamma * Math.cos(TAU * 0.5 * t - BETA * (2 - u))
  const envelope = (u: number) => Math.sqrt(Math.max(0, 1 + gamma * gamma + 2 * gamma * Math.cos(2 * BETA * (1 - u))))

  const status =
    signal === "cw"
      ? mag === 0
        ? "진행파: 포락선이 어디서나 같은 높이"
        : `포락선 최고 ${fixed(1 + mag, 2)}, 최저 ${fixed(1 - mag, 2)}`
      : incidentAt <= 1
        ? "입사 펄스 →"
        : mag === 0
          ? "부하에 도달: 완전히 흡수됨"
          : `← 반사 펄스(입사의 ${gammaText} 배)`

  let note: { tone: "neutral" | "good" | "warn" | "bad"; text: string }
  if (mag === 0) note = { tone: "good", text: "부하가 선로의 특성 임피던스와 정확히 같다: 파동이 끝에서 완전히 흡수되고 전혀 반사되지 않는다. 이것이 '정합'이며, 전력이 모두 부하로 전달된다." }
  else if (zl === 0) note = { tone: "bad", text: "단락: 부하 양단의 전압은 0일 수밖에 없으므로, 선로에 크기가 같고 방향이 반대인 파동이 생겨 되돌아간다. 전력이 모두 되돌아오고, 한 푼도 전달되지 않는다." }
  else if (!Number.isFinite(zl)) note = { tone: "bad", text: "개방: 전류가 갈 곳이 없어 끝에서 전압이 두 배로 겹쳐진 뒤 그대로 되튄다. 전력이 모두 되돌아오고, 한 푼도 전달되지 않는다." }
  else {
    const side = gamma > 0 ? `부하가 ${Z0} Ω보다 크다, 반사파와 입사파가 같은 위상` : `부하가 ${Z0} Ω보다 작다, 반사파와 입사파가 반대 위상`
    const amount = `반사 진폭은 입사의 ${percent(mag)}，${percent(reflected, reflected < 0.1 ? 1 : 0)} 만큼의 전력이 되돌아간다`
    note =
      vswr <= 1.5
        ? { tone: "good", text: `${side}，${amount}. 정재파비가 1.5를 넘지 않으면, 공학적으로는 정합이 꽤 좋은 편이다.` }
        : vswr <= 3
          ? { tone: "warn", text: `${side}，${amount}. 정재파비가 1.5를 넘으면, 보통 안테나와 전력 증폭기 사이에 정합 회로를 넣어야 한다.` }
          : { tone: "bad", text: `${side}，${amount}심각한 부정합: 되돌아오는 전력이 송신기의 전력 증폭기를 태워 버릴 수도 있습니다.` }
  }

  return (
    <Lab
      title="전송선로에서의 반사"
      hint="부하 임피던스를 바꿔 가며, 파동이 선로 끝에 닿았을 때 얼마나 되돌아오는지, 그리고 극성이 같은지 반대인지 확인하세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setZl(150)
        setSignal("pulse")
      }}
    >
      <LabStage>
        <Canvas height={214} label={`50 Ω 전송선로에 연결한 ${formatLoad(zl)} 부하: 선로 위 전압 파형, 반사 계수 ${gammaText}`}>
          {(w) => {
            // line from xs to xl; voltage plot above it: 0 V on y = 84, 30 px per unit
            const xs = 30
            const xl = w - 30
            const len = xl - xs
            const y0 = 84
            const unit = 30
            const n = 220
            let d = ""
            let top = ""
            let bottom = ""
            for (let i = 0; i <= n; i++) {
              const u = i / n
              const x = (xs + u * len).toFixed(1)
              d += `${i ? "L" : "M"}${x} ${(y0 - unit * voltage(u)).toFixed(1)}`
              if (signal === "cw") {
                const e = unit * envelope(u)
                top += `${i ? "L" : "M"}${x} ${(y0 - e).toFixed(1)}`
                bottom += `${i ? "L" : "M"}${x} ${(y0 + e).toFixed(1)}`
              }
            }
            const lx = w - 14 // the load sits here, the source at x = 14
            return (
              <>
                <Label x={xs} y={14} anchor="start" size={12} muted>
                  {status}
                </Label>
                {/* voltage scale */}
                <g stroke="var(--border)" strokeWidth={1}>
                  <line x1={xs} x2={xl} y1={y0 - unit} y2={y0 - unit} />
                  <line x1={xs} x2={xl} y1={y0 + unit} y2={y0 + unit} />
                  <line x1={xl} x2={xl} y1={24} y2={144} strokeDasharray="3 4" />
                </g>
                <line x1={xs} x2={xl} y1={y0} y2={y0} stroke="var(--input)" strokeWidth={1} />
                <Label x={xs - 6} y={y0 - unit + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  +1
                </Label>
                <Label x={xs - 6} y={y0 + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  0
                </Label>
                <Label x={xs - 6} y={y0 + unit + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  −1
                </Label>
                {signal === "cw" && <path d={`${top}${bottom}`} stroke={trace.ref} strokeWidth={1.25} strokeDasharray="4 4" />}
                <path d={d} stroke={trace.voltage} strokeWidth={2} />

                {/* the line itself: two conductors, source on the left, load on the right */}
                <rect x={xs} y={162} width={len} height={28} fill="var(--muted)" stroke="none" />
                <path d={`M14 168V162H${lx - (Number.isFinite(zl) ? 0 : 6)}M14 184V190H${lx - (Number.isFinite(zl) ? 0 : 6)}`} />
                <circle cx={14} cy={176} r={8} fill="var(--sunken)" />
                <path d="M9 176C10.5 171 12.5 171 14 176S17.5 181 19 176" strokeWidth={1.25} />
                <Label x={(xs + xl) / 2} y={180.5} size={12} muted>
                  전송선로 Z₀ = {Z0} Ω
                </Label>
                {zl === 0 ? (
                  <path d={`M${lx} 162V190`} />
                ) : Number.isFinite(zl) ? (
                  <>
                    <path d={`M${lx} 162V168M${lx} 184V190`} />
                    <rect x={lx - 5} y={168} width={10} height={16} fill="var(--sunken)" />
                  </>
                ) : (
                  <>
                    <circle cx={lx - 6} cy={162} r={2.5} fill="var(--sunken)" />
                    <circle cx={lx - 6} cy={190} r={2.5} fill="var(--sunken)" />
                  </>
                )}
                <Label x={4} y={208} anchor="start" size={12} muted>
                  신호원 {Z0} Ω
                </Label>
                <Label x={w - 4} y={208} anchor="end" size={12} muted>
                  부하 {zl === 0 ? "단락" : Number.isFinite(zl) ? formatSI(zl, "Ω") : "개방"}
                </Label>
              </>
            )
          }}
        </Canvas>
      </LabStage>
      <LabControls>
        <SliderField label="부하 임피던스 ZL" value={zl} onChange={(v) => setZl(Number(v.toPrecision(2)))} min={5} max={500} log format={formatLoad} />
        <ControlField label="극단적인 경우">
          <Button size="sm" aria-pressed={zl === 0} className={zl === 0 ? "border-foreground" : undefined} onClick={() => setZl(0)}>
            단락
          </Button>
          <Button size="sm" aria-pressed={zl === Z0} className={zl === Z0 ? "border-foreground" : undefined} onClick={() => setZl(Z0)}>
            정합 {Z0} Ω
          </Button>
          <Button size="sm" aria-pressed={zl === Infinity} className={zl === Infinity ? "border-foreground" : undefined} onClick={() => setZl(Infinity)}>
            개방
          </Button>
        </ControlField>
        <ControlField label="입력 신호">
          <Segmented
            size="sm"
            value={signal}
            onValueChange={setSignal}
            options={[
              { value: "pulse", label: "단일 펄스" },
              { value: "cw", label: "연속 정현파" },
            ]}
            aria-label="입력 신호"
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="반사 계수 Γ" value={gammaText} color={trace.voltage} sub={<Tex>{String.raw`(Z_L - Z_0)/(Z_L + Z_0)`}</Tex>} />
        <Readout label="정재파비 VSWR" value={Number.isFinite(vswr) ? fixed(vswr, 2) : "∞"} sub={<Tex>{String.raw`(1 + |\Gamma|)/(1 - |\Gamma|)`}</Tex>} />
        <Readout label="반사 손실" value={formatDb(returnLoss)} sub="−20 · log|Γ|" />
        <Readout label="부하에 전달되는 전력" value={percent(1 - reflected, 1)} sub={`반사 ${percent(reflected, 1)}`} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
