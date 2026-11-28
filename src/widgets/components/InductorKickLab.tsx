import * as React from "react"
import {
  Battery,
  Diode,
  Inductor,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  PlayButton,
  Plot,
  Readout,
  Resistor,
  Schematic,
  SliderField,
  Switch,
  SwitchField,
  Tex,
  Wire,
  formatSI,
  tex,
  trace,
  useFrame,
  usePlayback,
} from "@/lab"

const VS = 12
/** Forward drop of the freewheel diode. */
const VF = 0.7
/**
 * With no diode the voltage across the opening switch climbs until something
 * gives: here the contact gap is taken to break down (arc) at 350 V.
 */
const VBD = 350
/** Seconds of circuit time on each side of the switch event. */
const HALF = 5e-3
/** Slow motion: one second on screen is one millisecond in the circuit. */
const SLOW = 1e-3

interface Wave {
  /** Coil current, t seconds after the switch moved. */
  i: (t: number) => number
  /** Voltage across the switch. */
  v: (t: number) => number
  /** When the coil runs out of current (open switch only). */
  tEnd: number
}

/** Switch closed: L·di/dt = Vs − i·R, so the current climbs towards Vs / R with τ = L / R. */
function closedWave(i0: number, r: number, l: number): Wave {
  const tau = l / r
  const iFinal = VS / r
  return { i: (t) => iFinal + (i0 - iFinal) * Math.exp(-t / tau), v: () => 0, tEnd: Infinity }
}

/**
 * Switch open: the coil keeps its current flowing through whatever clamps it,
 * the diode (0.7 V) or the arc across the contacts (VBD − Vs), until it runs dry:
 * L·di/dt = −(Vclamp + i·R). A low clamp voltage means a slow, gentle decay; a
 * high one means the current is gone in microseconds.
 */
function openWave(i0: number, r: number, l: number, diode: boolean): Wave {
  const tau = l / r
  const vClamp = diode ? VF : VBD - VS
  const tEnd = i0 > 1e-9 ? tau * Math.log(1 + (i0 * r) / vClamp) : 0
  return {
    i: (t) => (t < tEnd ? Math.max(0, (i0 + vClamp / r) * Math.exp(-t / tau) - vClamp / r) : 0),
    v: (t) => (t < tEnd ? VS + vClamp : VS),
    tEnd,
  }
}

/** Sample times across [ta, tb], with extra points inside a short spike and on both sides of its end. */
function sampleTimes(w: Wave, ta: number, tb: number, n = 60): number[] {
  if (!(tb > ta)) return [ta]
  const ts = Array.from({ length: n + 1 }, (_, k) => ta + ((tb - ta) * k) / n)
  if (w.tEnd > ta && w.tEnd < tb) {
    for (let k = 1; k < 8; k++) if ((w.tEnd * k) / 8 > ta) ts.push((w.tEnd * k) / 8)
    ts.push(w.tEnd * (1 - 1e-9), w.tEnd)
  }
  return ts.sort((a, b) => a - b)
}

const INITIAL_PREV = { dur: HALF, i0: 0 }
/** Start with the event already played out, so the first picture is the complete turn-off. */
const FINISHED = 1

/**
 * A coil (L in series with its winding resistance R) switched on and off, with
 * and without a freewheel diode. Shown like a scope triggered on the switch:
 * the 5 ms before it moved on the left, what follows on the right, in slow motion.
 */
export function InductorKickLab() {
  const [l, setL] = React.useState(0.1)
  const [r, setR] = React.useState(120)
  const [diode, setDiode] = React.useState(false)
  const [closed, setClosed] = React.useState(false)
  /** The phase before the last switch event: how long it lasted and the coil current when it began. */
  const [prev, setPrev] = React.useState(INITIAL_PREV)
  /** Circuit seconds since the switch last moved. */
  const [el, setEl] = React.useState(FINISHED)
  const playback = usePlayback()

  const tau = l / r
  const prevWave = closed ? openWave(prev.i0, r, l, diode) : closedWave(prev.i0, r, l)
  /** Coil current at the instant the switch moved: the same just before and just after. */
  const i0 = prevWave.i(prev.dur)
  const wave = closed ? closedWave(i0, r, l) : openWave(i0, r, l, diode)
  const limit = Math.max(HALF, closed ? 8 * tau : wave.tEnd * 1.02)
  useFrame((dt) => setEl((e) => Math.min(limit, e + dt * SLOW)), playback.playing && el < limit)

  const t = Math.min(el, limit)
  const iNow = wave.i(t) < 1e-6 ? 0 : wave.i(t)
  const vNow = wave.v(t)
  const kicked = !closed && i0 > 1e-3
  const arcing = kicked && !diode && t < 0.3e-3
  const iBattery = closed || !diode ? iNow : 0
  const iDiode = !closed && diode ? iNow : 0

  const flip = () => {
    setPrev({ dur: t, i0 })
    setClosed(!closed)
    setEl(0)
  }
  const restart = () => setEl(0)

  // the plotted window: [−5 ms, 0] is the tail of the previous phase, [0, now] the current one
  const tShown = Math.min(t, HALF)
  const pts: { x: number; i: number; v: number }[] = []
  if (prev.dur < HALF) {
    // before the previous phase began, the switch sat where it is now
    const before = { i: prev.i0, v: closed ? 0 : VS }
    pts.push({ x: -HALF * 1e3, ...before }, { x: -prev.dur * 1e3, ...before })
  }
  for (const tp of sampleTimes(prevWave, Math.max(0, prev.dur - HALF), prev.dur)) pts.push({ x: (tp - prev.dur) * 1e3, i: prevWave.i(tp), v: prevWave.v(tp) })
  for (const tc of sampleTimes(wave, 0, tShown)) pts.push({ x: tc * 1e3, i: wave.i(tc), v: wave.v(tc) })

  const xAxis = { min: -HALF * 1e3, max: HALF * 1e3, label: "시간 (ms)" }
  const event = { x: 0, label: closed ? "스위치 닫기" : "스위치 열기" }

  return (
    <Lab
      title="코일의 차단 시 전압 스파이크"
      hint="1000배 느리게 재생: 화면의 1초가 회로에서는 1밀리초입니다. 스위치를 닫고 전류가 오를 때까지 기다린 뒤 여세요; 그다음 환류 다이오드를 추가해 다시 해보세요."
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setL(0.1)
        setR(120)
        setDiode(false)
        setClosed(false)
        setPrev(INITIAL_PREV)
        setEl(FINISHED)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Battery (40,110) vertical: + (40,80), − (40,140). Top rail y = 30.
            Coil on the right: L (230,60) vertical (230,30) – (230,90), then R (230,120) (230,90) – (230,150).
            Diode (170,90) rot 270: anode (170,120) at the bottom, cathode (170,60) towards the + rail.
            Switch (140,170) on the bottom rail: (110,170) – (170,170).
          */}
          <Schematic width={300} height={205} label={`12 V 전원, 스위치, 그리고 코일 하나(인덕턴스 L과 코일 저항 R 직렬)${diode ? "， 코일 양단에 프리휠링 다이오드를 역병렬로 연결" : ""}`}>
            <Wire points={[[40, 80], [40, 30], [170, 30]]} current={iBattery} scale={0.2} />
            <Wire points={[[170, 30], [230, 30]]} current={iNow} scale={0.2} />
            <Wire points={[[230, 150], [230, 170], [170, 170]]} current={iBattery} scale={0.2} />
            <Wire points={[[110, 170], [40, 170], [40, 140]]} current={iBattery} scale={0.2} />
            <g opacity={diode ? undefined : 0.3}>
              <Wire points={[[230, 150], [170, 150], [170, 120]]} current={iDiode} scale={0.2} />
              <Wire points={[[170, 60], [170, 30]]} current={iDiode} scale={0.2} />
              <Diode x={170} y={90} rot={270} label="환류" value="다이오드" labelSide="left" />
            </g>
            {diode && <Junction x={170} y={30} />}
            {diode && <Junction x={230} y={150} />}
            <rect x={214} y={36} width={82} height={108} rx={4} stroke="var(--muted-foreground)" strokeWidth={1.25} strokeDasharray="4 4" />
            <Label x={268} y={26} muted>
              코일
            </Label>
            <Battery x={40} y={110} rot={90} label={`${VS} V`} />
            <Inductor x={230} y={60} rot={90} label="L" value={formatSI(l, "H")} />
            <Resistor x={230} y={120} rot={90} label="R" value={formatSI(r, "Ω")} />
            <Switch x={140} y={170} closed={closed} onClick={flip} />
            {arcing && (
              <>
                <path d="M153 152v4M153 164v3M145 160h4M157 160h4M147.5 154.5l2.5 2.5M158.5 154.5l-2.5 2.5M158.5 165.5l-2.5 -2.5" stroke={trace.power} />
                <Label x={141} y={152} anchor="end" color={trace.power}>
                  아크
                </Label>
              </>
            )}
            <Label x={140} y={194} color={trace.voltage}>
              스위치 양단 {formatSI(vNow, "V")}
            </Label>
          </Schematic>
          <div className="flex min-w-0 flex-col gap-3">
            <Plot
              height={160}
              x={xAxis}
              y={{ min: 0, max: 250, label: "코일 전류 (mA)" }}
              series={[{ points: pts.map((p) => [p.x, p.i * 1e3] as const), label: "코일 전류", color: trace.current }]}
              lines={[event]}
              markers={[
                ...(closed ? [] : [{ x: 0, y: i0 * 1e3, label: formatSI(i0, "A") }]),
                { x: tShown * 1e3, y: iNow * 1e3, color: trace.current },
              ]}
            />
            <Plot
              height={160}
              x={xAxis}
              y={{ min: 0, max: 400, label: "스위치 양단 전압 (V)" }}
              series={[{ points: pts.map((p) => [p.x, p.v] as const), label: "스위치 양단 전압", color: trace.voltage }]}
              lines={[event, { y: VS, label: `전원 ${VS} V` }]}
              markers={[
                ...(kicked ? [{ x: 0, y: wave.v(0), label: formatSI(wave.v(0), "V") }] : []),
                { x: tShown * 1e3, y: vNow, color: trace.voltage },
              ]}
            />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <SliderField
          label="인덕터 L"
          value={l}
          onChange={(v) => {
            setL(v)
            restart()
          }}
          min={0.02}
          max={0.5}
          log
          unit="H"
        />
        <SliderField
          label="코일 저항 R"
          value={r}
          onChange={(v) => {
            setR(v)
            restart()
          }}
          min={60}
          max={480}
          log
          unit="Ω"
        />
        <SwitchField label="스위치 닫기" checked={closed} onChange={(on) => on !== closed && flip()} />
        <SwitchField
          label="프리휠링 다이오드 추가"
          hint="코일 양단에 역병렬 연결"
          checked={diode}
          onChange={(on) => {
            setDiode(on)
            restart()
          }}
        />
      </LabControls>
      <LabReadouts>
        <Readout label={<>시간 상수 <Tex>{String.raw`\tau = L/R`}</Tex></>} value={formatSI(tau, "s")} />
        <Readout label={<>정상 상태 전류 <Tex>{"V/R"}</Tex></>} value={formatSI(VS / r, "A")} />
        <Readout label="코일 전류" value={formatSI(iNow, "A")} color={trace.current} />
        <Readout label="스위치 양단 전압" value={formatSI(vNow, "V")} color={trace.voltage} />
        <Readout label={<>코일 저장 에너지 <Tex>{String.raw`\tfrac{1}{2}LI^2`}</Tex></>} value={formatSI(0.5 * l * iNow * iNow, "J")} />
      </LabReadouts>
      {closed ? (
        <LabNote>
          스위치를 닫으면 전류가 한 번에 오르지 않고, <Tex>{String.raw`\tau = \frac{L}{R} = ${tex.si(tau, "s")}`}</Tex> 단위로 서서히 올라가며, 약 <Tex>{String.raw`5\tau`}</Tex> 후 안정됨{" "}
          <Tex>{String.raw`\frac{V}{R} = ${tex.si(VS / r, "A")}`}</Tex>. 인덕턴스가 클수록, 코일 저항이 작을수록 더 느리게 올라갑니다.
        </LabNote>
      ) : !kicked ? (
        <LabNote>스위치를 열 때 코일에 아직 전류가 없어 아무 일도 일어나지 않습니다. 먼저 스위치를 닫아 전류를 올린 뒤에 여십시오.</LabNote>
      ) : diode ? (
        <LabNote tone="good">
          프리휠링 다이오드 있음:{formatSI(i0, "A")} 의 전류가 다이오드로 우회해 코일 안을 순환하며, 이 전류는 {formatSI(wave.tEnd, "s")} 을 통해 서서히 소진됩니다. 스위치 양단 전압은 전원보다 다이오드 순방향 전압 강하만큼만 높습니다:
          <Tex>{String.raw`${VS}\,\mathrm{V} + ${VF}\,\mathrm{V} = ${tex.si(VS + VF, "V")}`}</Tex>。
        </LabNote>
      ) : (
        <LabNote tone="bad">
          프리휠링 다이오드 없음:{formatSI(i0, "A")} 의 전류는 흐를 곳이 없어 약 {formatSI(wave.tEnd, "s", 2)} 만에 차단됩니다. 코일은 전류가 급변하지 않도록 스위치 양단 전압을 약 {VBD} V (여기서는 접점 간격이 이 전압에서 절연 파괴되어 아크가 생긴다고 계산함)로, 전원 전압의 {Math.round(VBD / VS)} 배입니다. 트랜지스터를 스위치로 쓰면 소자가 파괴됩니다.
        </LabNote>
      )}
    </Lab>
  )
}
