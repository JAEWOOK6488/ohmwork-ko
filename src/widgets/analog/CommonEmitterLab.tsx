import * as React from "react"
import { Bjt, Capacitor, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, TAU, Tex, Wire, fixed, formatSI, sig, trace } from "@/lab"

const VCC = 12
const RC = 4700
const RE = 470
const BETA = 200
const ALPHA = BETA / (BETA + 1)
const IS = 1.4e-14 // saturation current: VBE ≈ 0.65 V at 1.2 mA
const VT = 0.02585 // thermal voltage at room temperature
const VCE_SAT = 0.2
const I_CUT = 0.08e-3 // below this the transistor is as good as off (its own re has grown past Re)
const WINDOW = 2 // ms: two periods of a 1 kHz sine
const SAMPLES = 400

/**
 * Large-signal model of the stage for a given base voltage.
 * Emitter: vb = VBE + IE·RE with IE = IS·(exp(VBE / VT) − 1), solved by bisection.
 * Collector: VCC − α·IE·RC while active; in saturation it sits VCE_SAT above the emitter.
 */
function stage(vb: number) {
  if (vb <= 0) return { ve: 0, vc: VCC, ic: 0, sat: false }
  let lo = 0
  let hi = Math.min(vb, 0.9)
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2
    if (mid + IS * (Math.exp(mid / VT) - 1) * RE < vb) lo = mid
    else hi = mid
  }
  const ve = Math.max(0, vb - (lo + hi) / 2)
  const active = VCC - ALPHA * (ve / RE) * RC
  const floor = ve + VCE_SAT
  const sat = active < floor
  const vc = sat ? floor : active
  return { ve, vc, ic: (VCC - vc) / RC, sat }
}

/** The load line: every (VCE, IC) pair the resistors allow. */
const loadLine = (vce: number) => (VCC - vce) / (RC + RE / ALPHA)
// where the load line meets saturation
const VE_SAT = (VCC - VCE_SAT) / ((ALPHA * RC) / RE + 1)
const IC_SAT = (VCC - VCE_SAT - VE_SAT) / RC

const volts = (v: number) => `${fixed(v, 2)} V`

/** Common-emitter amplifier with divider bias and an emitter resistor: move the operating point, watch the output clip. */
export function CommonEmitterLab() {
  const [vbias, setVbias] = React.useState(1.2)
  const [amp, setAmp] = React.useState(0.2)

  const q = stage(vbias)
  const qVce = q.vc - q.ve
  const qCut = q.ic < I_CUT
  // small-signal gain at the operating point: slope of the collector voltage against the base voltage
  const gain = (stage(vbias + 0.001).vc - stage(vbias - 0.001).vc) / 0.002

  const wave = React.useMemo(() => {
    const base: [number, number][] = []
    const collector: [number, number][] = []
    let vcMin = Infinity
    let vcMax = -Infinity
    let vceMin = Infinity
    let vceMax = -Infinity
    let icMin = Infinity
    let satHit = false
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const vb = vbias + amp * Math.sin(TAU * t)
      const s = stage(vb)
      base.push([t, vb])
      collector.push([t, s.vc])
      vcMin = Math.min(vcMin, s.vc)
      vcMax = Math.max(vcMax, s.vc)
      vceMin = Math.min(vceMin, s.vc - s.ve)
      vceMax = Math.max(vceMax, s.vc - s.ve)
      icMin = Math.min(icMin, s.ic)
      satHit = satHit || s.sat
    }
    return { base, collector, vcMin, vcMax, vceMin, vceMax, satHit, cutHit: icMin < I_CUT }
  }, [vbias, amp])

  const vpp = wave.vcMax - wave.vcMin
  const clipped = amp > 0 && (wave.satHit || wave.cutHit)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (q.sat) {
    tone = "bad"
    note = `바이어스가 너무 높아 신호가 없어도 트랜지스터가 이미 포화 상태입니다: 컬렉터 전압 ${volts(q.vc)}, 이미터보다 0.2 V만 높습니다. 입력이 어떻게 바뀌어도 출력은 베이스에 따라 조금 흔들릴 뿐 더 이상 증폭되지 않습니다. 바이어스를 낮추세요.`
  } else if (qCut) {
    tone = "bad"
    note = `바이어스가 너무 낮아 신호가 없을 때 트랜지스터가 거의 도통하지 않습니다(차단). 컬렉터 전압은 전원의 12 V에 붙어 있습니다. 입력이 위로 올라가는 짧은 구간만 트랜지스터를 켤 수 있고, 나머지 시간에는 출력이 평평합니다. 바이어스를 높이세요.`
  } else if (amp === 0) {
    tone = "neutral"
    note = `입력 신호가 없습니다: 회로는 정적 동작점에 머물고, 컬렉터 전류 ${formatSI(q.ic, "A")}, 컬렉터 전압 ${volts(q.vc)}。`
  } else if (wave.satHit && wave.cutHit) {
    tone = "bad"
    note = "입력이 너무 큽니다: 출력이 아래로는 포화에, 위로는 차단에 부딪혀 양쪽이 모두 잘립니다. 입력 진폭을 줄이세요."
  } else if (wave.satHit) {
    tone = "bad"
    note = `동작점이 높음(정적 전류 ${formatSI(q.ic, "A")}): 컬렉터 전압이 아래로 ${volts(wave.vcMin)} 까지 내려가면 포화되어 이미터보다 0.2 V만 높은 상태에서 더 내려가지 못하고, 파형 아랫부분이 잘립니다. 이를 포화 왜곡이라 하며 바이어스를 낮추세요.`
  } else if (wave.cutHit) {
    tone = "bad"
    note = `동작점이 낮음(정적 전류 ${formatSI(q.ic, "A")}): 전류가 0이 되면 트랜지스터가 차단되어 컬렉터 전압이 전원의 12 V에 붙고, 파형 윗부분이 잘립니다. 이를 차단 왜곡이라 하며 바이어스를 높이세요.`
  } else {
    note = `왜곡 없음: 입력 피크-투-피크 ${formatSI(2 * amp, "V")}, 출력 피크-투-피크 ${formatSI(vpp, "V")}, 증폭률 약 ${sig(vpp / (2 * amp), 2)} 배. 입력이 올라갈 때 출력은 내려가며, 두 신호는 반전됩니다.`
  }

  const satEndFree = !q.sat && (IC_SAT - q.ic) * 1000 > 0.35
  const cutEndFree = q.ic * 1000 > 0.35

  return (
    <Lab
      title="공통 이미터 증폭 회로 실험대"
      hint="베이스 바이어스를 드래그해 동작점 Q를 부하선을 따라 옮겨 보세요. 그다음 입력을 키워 출력이 어느 쪽에서 먼저 잘리는지 확인하세요."
      onReset={() => {
        setVbias(1.2)
        setAmp(0.2)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Supply bus along y = 40, rail at (145, 40).
           * Bias divider on x = 96: R1 (96, 70) → base node (96, 140) → R2 (96, 180) → ground (96, 210).
           * Transistor (180, 140): base (150, 140), collector (194, 110), emitter (194, 170).
           * Rc (194, 70): ends (194, 40) and (194, 100). Re (194, 200): ends (194, 170) and (194, 230).
           * C1 (50, 140): ends (20, 140) and (80, 140). C2 (252, 104): ends (222, 104) and (282, 104).
           */}
          <Schematic width={312} height={256} label="분압식 바이어스 공통 이미터 증폭 회로">
            <Wire points={[[145, 40], [96, 40]]} />
            <Wire points={[[145, 40], [194, 40]]} current={q.ic} scale={IC_SAT} />
            <Rail x={145} y={40} label="12 V" />
            <Resistor x={96} y={70} rot={90} label="R1" labelSide="left" />
            <Wire points={[[96, 100], [96, 150]]} />
            <Resistor x={96} y={180} rot={90} label="R2" labelSide="left" variable />
            <Ground x={96} y={210} />
            <Junction x={96} y={140} />
            <Wire points={[[96, 140], [150, 140]]} />
            <Resistor x={194} y={70} rot={90} label="Rc" value="4.7 kΩ" labelSide="left" />
            <Wire points={[[194, 100], [194, 110]]} />
            <Junction x={194} y={104} />
            <Bjt x={180} y={140} />
            <Resistor x={194} y={200} rot={90} label="Re" value="470 Ω" />
            <Ground x={194} y={230} />
            <Wire points={[[14, 140], [20, 140]]} />
            <Capacitor x={50} y={140} label="C1" />
            <Wire points={[[80, 140], [96, 140]]} />
            <Port x={14} y={140} label="입력" side="top" />
            <Wire points={[[194, 104], [222, 104]]} />
            <Capacitor x={252} y={104} label="C2" labelSide="bottom" />
            <Wire points={[[282, 104], [294, 104]]} />
            <Port x={294} y={104} label="출력" side="top" />
            <Label x={123} y={132} color={trace.second}>
              {volts(vbias)}
            </Label>
            <Label x={208} y={84} anchor="start" color={trace.voltage}>
              {volts(q.vc)}
            </Label>
            <Label x={206} y={176} anchor="start" muted>
              {volts(q.ve)}
            </Label>
          </Schematic>
          <Plot
            height={230}
            ariaLabel="부하선과 정적 동작점"
            x={{ min: 0, max: 12, label: "VCE (V)", ticks: [0, 3, 6, 9, 12] }}
            y={{ min: 0, max: 3, label: "IC (mA)" }}
            series={[
              { fn: (v) => loadLine(v) * 1000, label: "부하선", color: trace.ref },
              {
                points: [
                  [wave.vceMin, loadLine(wave.vceMin) * 1000],
                  [wave.vceMax, loadLine(wave.vceMax) * 1000],
                ],
                label: "신호 진동 범위",
                color: trace.voltage,
                width: 4,
              },
            ]}
            markers={[
              ...(q.sat ? [] : [{ x: VCE_SAT, y: IC_SAT * 1000, label: satEndFree ? "포화" : undefined, color: trace.ref }]),
              { x: VCC, y: 0, label: cutEndFree ? "차단" : undefined, color: trace.ref },
              { x: qVce, y: q.ic * 1000, label: q.sat ? "Q(포화)" : qCut ? "Q(차단)" : "Q", color: trace.current },
            ]}
          />
        </div>
        <div className="mt-4">
          <Plot
            height={230}
            ariaLabel="베이스와 컬렉터의 전압 파형"
            x={{ min: 0, max: WINDOW, label: "시간 (ms)" }}
            y={{ min: 0, max: 14, label: "전압 (V)", ticks: [0, 3, 6, 9, 12] }}
            series={[
              { points: wave.collector, label: "컬렉터 전압(출력)", color: trace.voltage },
              { points: wave.base, label: "베이스 전압(바이어스 + 입력)", color: trace.second },
              {
                points: [
                  [0, q.vc],
                  [WINDOW, q.vc],
                ],
                label: "정지 상태의 컬렉터 전압",
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
            ]}
            lines={[{ y: VCC, label: "전원 12 V" }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="베이스 바이어스 VB(R2 조정)" value={vbias} onChange={setVbias} min={0.4} max={2.4} step={0.01} format={volts} color={trace.second} />
        <SliderField label="입력 진폭(피크)" value={amp} onChange={setAmp} min={0} max={0.8} step={0.01} format={(v) => formatSI(v, "V")} />
      </LabControls>
      <LabReadouts>
        <Readout label="정지 IC" value={formatSI(q.ic, "A")} color={trace.current} />
        <Readout label="정지 VCE" value={volts(qVce)} sub={q.sat ? "포화됨" : qCut ? "차단됨" : "증폭 영역"} />
        <Readout label="전압 이득" value={q.sat || qCut ? "—" : `${fixed(gain, 1)} 배`} sub={q.sat || qCut ? "더 이상 증폭되지 않음" : <Tex>{String.raw`\approx -R_c / R_e = -10`}</Tex>} />
        <Readout label="출력 피크-피크 값" value={formatSI(vpp, "V")} color={trace.voltage} sub={clipped ? "클리핑됨" : undefined} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
