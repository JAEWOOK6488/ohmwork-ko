import * as React from "react"
import {
  Chip,
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  PlayButton,
  Plot,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Switch,
  SwitchField,
  Wire,
  clamp,
  fixed,
  formatSI,
  trace,
  usePlayback,
  useTime,
} from "@/lab"
import { smoothNoise } from "./shared"

type Mode = "up" | "down" | "float"

const VDD = 3.3
/** CMOS input thresholds: above 0.7·VDD is surely 1, below 0.3·VDD surely 0. */
const VIH = 0.7 * VDD
const VIL = 0.3 * VDD
/** Interference assumed to couple into the pin node (peak). Its voltage is this current times the pull resistor. */
const I_NOISE = 2e-6
/** The scope trace shows the last second, sampled on a fixed time grid so it scrolls without shimmering. */
const WINDOW = 1
const DT = 1 / 150

/** Pin voltage at time `tau` (s) for the present wiring. */
function pinVoltage(mode: Mode, pressed: boolean, r: number, tau: number): number {
  if (mode === "float") {
    // released: nothing sets the level, the pin follows whatever couples into it
    if (!pressed) return clamp(VDD / 2 + 2.6 * (0.75 * smoothNoise(tau * 5, 1) + 0.25 * smoothNoise(tau * 23, 2)), 0, VDD)
    return 0
  }
  const wobble = r * I_NOISE * (0.7 * smoothNoise(tau * 6, 3) + 0.3 * smoothNoise(tau * 19, 4))
  if (mode === "up") return pressed ? 0 : clamp(VDD - wobble, 0, VDD)
  return pressed ? VDD : clamp(wobble, 0, VDD)
}

/**
 * A push button on an input pin, with a pull-up, a pull-down or nothing at
 * all. Shows the pin voltage as a scrolling trace and what the MCU reads;
 * without a resistor the released pin floats and the reading jumps around.
 */
export function PullResistorLab() {
  const [mode, setMode] = React.useState<Mode>("up")
  const [pressed, setPressed] = React.useState(false)
  const [r, setR] = React.useState(10000)
  const playback = usePlayback()
  const t = useTime(playback.playing)

  // the last second of pin voltage; x is "seconds ago"
  const points: [number, number][] = []
  let lo = VDD
  let hi = 0
  for (let k = Math.ceil((t - WINDOW) / DT); k * DT <= t; k++) {
    const v = pinVoltage(mode, pressed, r, k * DT)
    points.push([k * DT - t, v])
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const vNow = pinVoltage(mode, pressed, r, t)
  points.push([0, vNow])
  lo = Math.min(lo, vNow)
  hi = Math.max(hi, vNow)

  const bit = vNow > VDD / 2 ? 1 : 0
  const reliable = lo >= VIH || hi <= VIL
  const hasR = mode !== "float"
  const i = hasR && pressed ? VDD / r : 0
  const wobble = r * I_NOISE
  const name = mode === "up" ? "풀업" : "풀다운"

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (mode === "float") {
    if (pressed) {
      tone = "warn"
      note = "누르고 있을 때는 버튼이 핀을 GND에 연결해 확실한 0을 읽습니다. 하지만 손을 떼면 핀을 아무도 제어하지 않게 됩니다."
    } else {
      tone = "bad"
      note = "핀 플로팅: 전압을 결정하는 것이 없어서 주변의 작은 간섭만으로도 측정값이 0과 1 사이에서 요동칩니다. 프로그램은 누군가 버튼을 마구 누르고 있다고 착각하게 됩니다."
    }
  } else if (pressed) {
    if (i > 0.002) {
      tone = "warn"
      note = `측정값은 문제없지만 저항이 너무 작습니다: 누르고 있는 동안 ${formatSI(i, "A")} 가 전원에서 GND로 그냥 흘러갑니다.`
    } else {
      note = `버튼을 누르면 핀이 곧바로 ${mode === "up" ? "접지" : " 3.3 V"}에 연결되고, 읽는 값은 ${bit}. 저항에 흐르는 전류는 ${formatSI(i, "A")}로 작아서 무시해도 됩니다.`
    }
  } else if (wobble > VIL) {
    tone = "bad"
    note = `저항이 너무 큽니다: 주변 간섭이 핀에 약 2 μA의 전류를 결합시킨다고 가정하면, 그 전류가 ${formatSI(r, "Ω")} 위에서 만드는 전압은 ${fixed(wobble, 2)} V 변동이며, ${mode === "up" ? "높음" : "낮음"}논리 레벨을 더는 믿을 수 없습니다.`
  } else if (wobble > 0.3) {
    tone = "warn"
    note = `놓았을 때 읽는 값은 ${bit}, 하지만 ${formatSI(r, "Ω")} 은 이미 너무 큽니다: 같은 간섭이 그 위에서 ${fixed(wobble, 2)} V의 변동을 만들어, 더 커지면 잘못 읽게 됩니다.`
  } else {
    tone = "good"
    note = `손을 떼면, ${name}저항이 핀을 ${mode === "up" ? "3.3 V" : "0 V"}에 연결되고, 읽는 값은 ${bit}로 끌어당깁니다. 입력 핀은 전류를 거의 끌지 않아 저항에 전압 강하가 없습니다.`
  }

  /*
   * Layout (250 × 180): one column at x = 80.
   *   rail (80, 30) · upper part (80, 60): A (80, 30), B (80, 90) · node (80, 90)
   *   lower part (80, 120): A (80, 90), B (80, 150) · ground (80, 150)
   *   node → pin: (80, 90) → (151, 90); chip body x 165–235, y 55–125
   * Pull-up: resistor above, button below. Pull-down: button above, resistor below.
   */
  const buttonY = mode === "down" ? 60 : 120
  const resistorY = mode === "down" ? 120 : 60
  const toggle = () => setPressed((p) => !p)

  return (
    <Lab
      title="버튼, 풀업, 풀다운"
      hint="세 가지 접법을 바꿔 가며, 버튼을 눌렀다 떼면서 핀 전압과 마이크로컨트롤러가 읽는 값을 확인하세요. 그다음 저항을 양 끝으로 끌어 보세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setMode("up")
        setPressed(false)
        setR(10000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={180} label="버튼을 마이크로컨트롤러 입력 핀에 연결하고 풀업 또는 풀다운 저항을 붙입니다">
            {hasR ? (
              <Rail x={80} y={30} label="3.3 V" />
            ) : (
              <Label x={80} y={56} muted>
                아무것도 연결 안 함
              </Label>
            )}
            {hasR && <Resistor x={80} y={resistorY} rot={90} label={`${name}저항`} value={formatSI(r, "Ω")} labelSide="left" />}
            <Switch x={80} y={buttonY} rot={90} closed={pressed} onClick={toggle} ariaLabel={pressed ? "버튼 놓기" : "버튼 누르기"} />
            <Label x={64} y={buttonY + 4.5} anchor="end">
              버튼
            </Label>
            <Ground x={80} y={150} />
            <Wire points={[[80, 90], [151, 90]]} />
            {hasR && <Junction x={80} y={90} />}
            {/* current only flows while the button is held: rail → resistor and button → ground */}
            {hasR && <Wire points={[[80, 30], [80, 150]]} current={i} scale={0.0033} color="none" />}
            <Label x={118} y={82} color={trace.voltage}>
              {fixed(vNow, 2)} V
            </Label>
            <Chip x={200} y={90} w={70} h={70} left={["GPIO"]} />
            <Label x={200} y={77} weight={600}>
              읽은 값 {bit}
            </Label>
            <Label x={200} y={114} muted>
              마이크로컨트롤러
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: -WINDOW, max: 0, label: "시간 (s)", ticks: [-1, -0.75, -0.5, -0.25, 0] }}
            y={{ min: -0.3, max: 3.7, label: "핀 전압 (V)", ticks: [0, 1, 2, 3] }}
            series={[{ points, label: "핀 전압", color: trace.voltage }]}
            lines={[
              { y: VIH, label: "2.31 V보다 높아야 1" },
              { y: VIL, label: "0.99 V보다 낮아야 0" },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="핀 외부 연결 방식">
          <Segmented
            aria-label="핀 외부 연결 방식"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "up", label: "풀업" },
              { value: "down", label: "풀다운" },
              { value: "float", label: "플로팅" },
            ]}
          />
        </ControlField>
        <SwitchField label="버튼 누른 상태" checked={pressed} onChange={setPressed} hint="그림의 버튼을 직접 클릭해도 됩니다" />
        <SliderField label="저항 값" value={r} onChange={setR} min={100} max={1e6} log snap="E12" unit="Ω" disabled={!hasR} />
      </LabControls>
      <LabReadouts>
        <Readout label="핀 전압" value={`${fixed(vNow, 2)} V`} color={trace.voltage} />
        <Readout label="마이크로컨트롤러 읽음" value={bit} sub={reliable ? "안정" : "불안정"} />
        <Readout label="저항의 전류" value={formatSI(i, "A")} color={trace.current} sub="누르고 있을 때만 흐름" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
