import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Plot, Readout, Schematic, SliderField, SwitchField, Tex, fixed, tex, trace, usePlayback, useTime } from "@/lab"
import { gaussianNoise } from "./noise"

/** Vibration added to each axis when the switch is on, in g (standard deviation). */
const VIBRATION = 0.15
/** Samples per second, and how many the plot keeps (2 s). */
const RATE = 40
const KEPT = 80
const NOISE_X = gaussianNoise(7, 1024)
const NOISE_Z = gaussianNoise(1913, 1024)

const AX_COLOR = trace.second
const AZ_COLOR = trace.third
const EST_COLOR = trace.fourth

// scene geometry: the board pivots about (CX, CY); 1 g is drawn G px long
const CX = 130
const CY = 112
const G = 72

const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
/** Tiny values print as 0, never as "−0.00". */
const tidy = (v: number, decimals: number) => fixed(Math.abs(v) < 0.5 * 10 ** -decimals ? 0 : v, decimals)

/** An arrow from (x1, y1) to (x2, y2); skipped when too short to read. */
function Vector({ x1, y1, x2, y2, color, width = 2, opacity }: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number; opacity?: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (len < 4) return null
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const head = Math.min(8, len * 0.6)
  const bx = x2 - ux * head
  const by = y2 - uy * head
  const f = (n: number) => n.toFixed(1)
  return (
    <path
      d={`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}M${f(bx - uy * 4)} ${f(by + ux * 4)}L${f(x2)} ${f(y2)}L${f(bx + uy * 4)} ${f(by - ux * 4)}`}
      stroke={color}
      strokeWidth={width}
      opacity={opacity}
    />
  )
}

/**
 * A board on a pivot: gravity splits into the accelerometer's X and Z axes
 * (sin and cos of the tilt), and atan2 turns the two readings back into the
 * angle. Switch vibration on and the computed angle starts to jump.
 */
export function TiltLab() {
  const [theta, setTheta] = React.useState(30)
  const [shake, setShake] = React.useState(false)
  const playback = usePlayback()
  const t = useTime(shake && playback.playing)

  const sin = Math.sin(rad(theta))
  const cos = Math.cos(rad(theta))
  // reading number k of the sensor: gravity's share on each axis, plus vibration
  const sample = (k: number) => {
    const idx = ((k % NOISE_X.length) + NOISE_X.length) % NOISE_X.length
    const ax = sin + (shake ? VIBRATION * NOISE_X[idx] : 0)
    const az = cos + (shake ? VIBRATION * NOISE_Z[idx] : 0)
    return { ax, az, angle: deg(Math.atan2(ax, az)) }
  }
  const kNow = Math.floor(t * RATE)
  const { ax, az, angle } = sample(kNow)
  const history: [number, number][] = []
  let sumSq = 0
  for (let j = 0; j <= KEPT; j++) {
    const a = sample(kNow - KEPT + j).angle
    history.push([(j - KEPT) / RATE, a])
    sumSq += (a - theta) ** 2
  }
  const jitter = Math.sqrt(sumSq / (KEPT + 1))

  // unit vectors of the board's axes on screen (y grows downward); positive tilt lifts the +X end
  const xHat = [cos, -sin] as const
  const zHat = [-sin, -cos] as const
  const at = (along: readonly [number, number], d: number): [number, number] => [CX + along[0] * d, CY + along[1] * d]
  // what each axis senses, drawn as a share of the gravity arrow
  const xTip = at(xHat, -G * ax)
  const zTip = at(zHat, -G * az)
  const sumTip: [number, number] = [xTip[0] + zTip[0] - CX, xTip[1] + zTip[1] - CY]
  const xAxisFrom = at(xHat, 64)
  const xAxisTo = at(xHat, 90)
  const xName = at(xHat, 102)
  const zAxisFrom = at(zHat, 16)
  const zAxisTo = at(zHat, 54)
  const zName = at(zHat, 66)
  const f = (n: number) => n.toFixed(1)

  const note = shake
    ? `여기에 ${VIBRATION} g 진동이 더해지면 계산된 각도가 실제 값 주변에서 어지럽게 흔들리며, 떨림은 약 ±${fixed(jitter, 0)}°입니다. 가속도계는 중력과 진동을 구분하지 못하므로 자이로스코프의 도움이 필요합니다.`
    : theta === 0
      ? (
          <>
            평평하게 놓음: 중력이 전부 Z축에 작용하고,<Tex>{String.raw`a_z = 1\,\mathrm{g}`}</Tex>，<Tex>{"a_x = 0"}</Tex>。
          </>
        )
      : Math.abs(theta) === 90
        ? "세워짐: 중력이 전부 X축에 작용하고, Z축 판독값은 0입니다."
        : (
          <>
            기판이 {fixed(theta, 0)}° 기울면: X축이 받는 값은 <Tex>{String.raw`\sin\theta = ${tex.num(tidy(sin, 2))}\,\mathrm{g}`}</Tex>，Z축이 받는 값은{" "}
            <Tex>{String.raw`\cos\theta = ${tex.num(tidy(cos, 2))}\,\mathrm{g}`}</Tex>。<Tex>{String.raw`\operatorname{atan2}(a_x, a_z)`}</Tex> 이렇게 해서 각도를 그대로 다시 계산해 냅니다.
          </>
        )

  return (
    <Lab
      title="중력으로 기울기 재기"
      hint="기울기를 조절하며, 중력이 X축과 Z축에 어떻게 나뉘는지 확인하세요. 이어서 진동을 켜서 가속도계만으로 계산한 각도가 얼마나 흔들리는지 보세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setTheta(30)
        setShake(false)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Scene (260 × 230), pivot at (130, 112). Board 120 × 12 turns about the pivot.
            Gravity: thick grey arrow straight down, 72 px = 1 g, tip (130, 184), caption left of the tip.
            Axis names sit 102 px (X) and 66 px (Z) from the pivot, so they stay inside at any angle
            (X at ±90°: y = 10 or 214; Z at ±90°: x = 64 or 196).
          */}
          <Schematic width={260} height={230} label="기울어진 회로 기판: 중력이 기판의 X축과 Z축으로 분해됨">
            <path d="M24 112H236" stroke="var(--border)" strokeDasharray="4 4" />
            <g transform={`rotate(${-theta} ${CX} ${CY})`}>
              <rect x={CX - 60} y={CY - 6} width={120} height={12} rx={2} fill="var(--background)" />
              <rect x={CX - 11} y={CY - 14} width={22} height={8} fill="currentColor" />
            </g>
            <Vector x1={xAxisFrom[0]} y1={xAxisFrom[1]} x2={xAxisTo[0]} y2={xAxisTo[1]} color="var(--muted-foreground)" width={1.5} />
            <Vector x1={zAxisFrom[0]} y1={zAxisFrom[1]} x2={zAxisTo[0]} y2={zAxisTo[1]} color="var(--muted-foreground)" width={1.5} />
            <Label x={xName[0]} y={xName[1] + 4.5} muted>
              X
            </Label>
            <Label x={zName[0]} y={zName[1] + 4.5} muted>
              Z
            </Label>
            <Vector x1={CX} y1={CY} x2={CX} y2={CY + G} color="var(--faint-foreground)" width={5} opacity={0.45} />
            <Label x={CX - 12} y={CY + G + 16} anchor="end" muted>
              중력 1 g
            </Label>
            <path d={`M${f(xTip[0])} ${f(xTip[1])}L${f(sumTip[0])} ${f(sumTip[1])}L${f(zTip[0])} ${f(zTip[1])}`} stroke="var(--faint-foreground)" strokeWidth={1} strokeDasharray="3 3" />
            <Vector x1={CX} y1={CY} x2={xTip[0]} y2={xTip[1]} color={AX_COLOR} width={2.5} />
            <Vector x1={CX} y1={CY} x2={zTip[0]} y2={zTip[1]} color={AZ_COLOR} width={2.5} />
            <circle cx={CX} cy={CY} r={3} fill="currentColor" stroke="none" />
          </Schematic>
          <Plot
            height={230}
            x={{ min: -KEPT / RATE, max: 0, label: "시간 (s)" }}
            y={{ min: -135, max: 135, ticks: [-90, -45, 0, 45, 90], label: "각도 (°)" }}
            series={[
              { points: history, label: "가속도계로 계산한 각도", color: EST_COLOR },
              { fn: () => theta, label: "실제 기울기", color: trace.ref, dashed: true },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="기울기 θ" value={theta} onChange={setTheta} min={-90} max={90} step={1} unit="°" />
        <SwitchField label="진동 노이즈 추가" hint="모터가 돌거나 손이 떨리는 경우처럼, 축마다 약 0.15 g가 추가됨" checked={shake} onChange={setShake} />
      </LabControls>
      <LabReadouts>
        <Readout label="X축 판독값 ax" value={`${tidy(ax, 2)} g`} color={AX_COLOR} sub="g·sin θ" />
        <Readout label="Z축 판독값 az" value={`${tidy(az, 2)} g`} color={AZ_COLOR} sub="g·cos θ" />
        <Readout label="역산 각도 atan2(ax, az)" value={`${tidy(angle, 1)}°`} color={EST_COLOR} />
        <Readout label="각도 떨림(최근 2초)" value={shake ? `±${fixed(jitter, 1)}°` : "0°"} />
      </LabReadouts>
      <LabNote tone={shake ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
