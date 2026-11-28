import * as React from "react"
import { Capacitor, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, Plot, Port, Readout, Resistor, Schematic, SliderField, SwitchField, Tex, Wire, fixed, formatSI, prefersReducedMotion, trace, useTime } from "@/lab"

/** High level of the PWM pin. */
const VH = 5
/** The LED branch: 330 Ω in series, about 2 V across a red LED. */
const I_LED = (VH - 2) / 330
/** The filter: 10 kΩ and 1 μF, a 10 ms time constant (cut-off about 16 Hz). */
const TAU_RC = 10e3 * 1e-6
/** Below this the eye sees the LED switching rather than dimming. */
const FLICKER_HZ = 50

const INITIAL = { duty: 30, f: 1000, rc: false }

/** The time window, like a scope's timebase: the next 1-2-5 value that fits at least four periods. */
function timebase(period: number) {
  const want = period * 4
  const decade = 10 ** Math.floor(Math.log10(want))
  const m = want / decade
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * decade
}

/**
 * The LED on the schematic. Fast PWM shows as steady, dimmed light; below the
 * flicker threshold it really blinks, in step with a clock that only this
 * small component re-renders on.
 */
function PwmLed({ duty, f }: { duty: number; f: number }) {
  const blink = f < FLICKER_HZ && duty > 0 && duty < 1 && !prefersReducedMotion()
  const t = useTime(blink)
  const brightness = blink ? ((t * f) % 1 < duty ? 1 : 0) : duty
  return <Led x={180} y={40} color="red" brightness={brightness} label="LED" labelSide="bottom" />
}

/**
 * PWM on a scope: duty cycle sets the average, frequency sets how fast it
 * repeats. An LED shows the average as brightness; an optional RC low-pass
 * turns it into a real (rippling) analog voltage.
 */
export function PwmLab() {
  const [dutyPct, setDutyPct] = React.useState(INITIAL.duty)
  const [f, setF] = React.useState(INITIAL.f)
  const [rc, setRc] = React.useState(INITIAL.rc)

  const duty = dutyPct / 100
  const period = 1 / f
  const tOn = duty * period
  const vAvg = duty * VH
  const span = timebase(period)

  // steady state of the RC filter: it climbs towards VH while the pin is high and decays towards 0 while it is low
  const a = tOn / TAU_RC
  const b = (period - tOn) / TAU_RC
  const vMax = duty <= 0 ? 0 : duty >= 1 ? VH : (VH * Math.expm1(-a)) / Math.expm1(-(a + b))
  const vMin = vMax * Math.exp(-b)
  const ripple = vMax - vMin

  const waves = React.useMemo(() => {
    const cycles = Math.ceil(span / period - 1e-9)
    const square: [number, number][] = []
    const filtered: [number, number][] = []
    if (duty <= 0 || duty >= 1) {
      square.push([0, vAvg], [span, vAvg])
      filtered.push([0, vAvg], [span, vAvg])
      return { square, filtered }
    }
    const STEPS = 16
    for (let k = 0; k < cycles; k++) {
      const t0 = k * period
      square.push([t0, VH], [t0 + tOn, 0])
      for (let i = 0; i < STEPS; i++) {
        const dt = (tOn * i) / STEPS
        filtered.push([t0 + dt, VH + (vMin - VH) * Math.exp(-dt / TAU_RC)])
      }
      for (let i = 0; i < STEPS; i++) {
        const dt = ((period - tOn) * i) / STEPS
        filtered.push([t0 + tOn + dt, vMax * Math.exp(-dt / TAU_RC)])
      }
    }
    square.push([cycles * period, VH])
    filtered.push([cycles * period, vMin])
    return { square, filtered }
  }, [span, period, duty, tOn, vAvg, vMin, vMax])

  const flicker = f < FLICKER_HZ && duty > 0 && duty < 1
  const iLed = duty * I_LED

  return (
    <Lab
      title="PWM 오실로스코프"
      hint="듀티 사이클을 드래그해 평균 전압과 LED 밝기를 확인하세요. 주파수를 수십 Hz 이하로 낮추면 LED가 실제로 깜빡입니다. 이어서 RC 필터를 켜서 구형파가 리플이 있는 직류로 뭉개지는 모습을 보세요."
      onReset={() => {
        setDutyPct(INITIAL.duty)
        setF(INITIAL.f)
        setRc(INITIAL.rc)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            PWM pin (20, 40) → 330 Ω (70…130, 40) → LED (150…210, 40) → ground at (236, 56).
            Filter branch from (44, 40): down to 10 kΩ (70…130, 110) → output node (160, 110) → 1 μF down to ground at (160, 170).
          */}
          <Schematic width={260} height={192} label="마이크로컨트롤러의 PWM 핀은 전류 제한 저항을 거쳐 LED를 켜고, 다른 경로는 RC 저역 통과 필터를 거쳐 평균 전압을 출력한다">
            <Label x={12} y={26} anchor="start" muted>
              PWM 핀
            </Label>
            <Wire points={[[20, 40], [70, 40]]} current={iLed} scale={0.01} />
            <Wire points={[[130, 40], [150, 40]]} current={iLed} scale={0.01} />
            <Wire points={[[210, 40], [236, 40], [236, 56]]} current={iLed} scale={0.01} />
            <Resistor x={100} y={40} value="330 Ω" />
            <PwmLed duty={duty} f={f} />
            <Ground x={236} y={56} />
            <g opacity={rc ? 1 : 0.3}>
              <Wire points={[[44, 40], [44, 110], [70, 110]]} />
              <Wire points={[[130, 110], [200, 110]]} />
              <Junction x={44} y={40} />
              <Junction x={160} y={110} />
              <Resistor x={100} y={110} value="10 kΩ" />
              <Capacitor x={160} y={140} rot={90} value="1 μF" />
              <Ground x={160} y={170} />
              <Port x={200} y={110} label="출력" color={rc ? trace.second : undefined} />
            </g>
            <Port x={20} y={40} color={trace.voltage} />
          </Schematic>
          <Plot
            height={240}
            x={{ min: 0, max: span, label: "시간 (자동 범위)", format: (v) => formatSI(v, "s") }}
            y={{ min: 0, max: 5.5, label: "전압 (V)", ticks: [0, 1, 2, 3, 4, 5] }}
            series={[
              { points: waves.square, label: "PWM 핀", color: trace.voltage, step: true },
              {
                points: [
                  [0, vAvg],
                  [span, vAvg],
                ],
                label: "평균 전압",
                color: trace.good,
                dashed: true,
              },
              ...(rc ? [{ points: waves.filtered, label: "RC 필터 후", color: trace.second }] : []),
            ]}
            ariaLabel="PWM 구형파, 그 평균 전압, 그리고 RC 필터를 거친 전압"
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="듀티 사이클" value={dutyPct} onChange={setDutyPct} min={0} max={100} step={1} unit="%" color={trace.voltage} />
        <SliderField label="PWM 주파수" value={f} onChange={setF} min={1} max={50000} log unit="Hz" />
        <SwitchField label="RC 저역 통과 필터 추가" checked={rc} onChange={setRc} hint="10 kΩ + 1 μF, 시간 상수 10 ms" />
      </LabControls>
      <LabReadouts>
        <Readout label="평균 전압" value={`${fixed(vAvg, 2)} V`} sub={<Tex>{String.raw`${dutyPct}\% \times ${VH}\,\mathrm{V}`}</Tex>} color={trace.good} />
        <Readout label="주기" value={formatSI(period, "s")} />
        <Readout label="고레벨 시간" value={formatSI(tOn, "s")} color={trace.voltage} />
        {rc && <Readout label="필터 후 리플" value={formatSI(ripple, "V")} sub="피크-피크 값" color={trace.second} />}
      </LabReadouts>
      <LabNote tone={flicker || (rc && ripple > 0.5) ? "warn" : rc && duty > 0 && duty < 1 ? "good" : "neutral"}>
        {flicker
          ? `${formatSI(f, "Hz")} 너무 느립니다: 매번 켜짐 ${formatSI(tOn, "s")}과 꺼짐 ${formatSI(period - tOn, "s")}, 사람 눈에도 LED가 켜졌다 꺼졌다 하는 것이 보인다. 밝기 조절은 최소 수백 Hz는 되어야 한다.`
          : duty <= 0
            ? "듀티 사이클 0%: 핀이 계속 LOW라 LED는 꺼지고, 평균 전압은 0 V다."
            : duty >= 1
              ? `듀티 사이클 100%: 핀이 계속 HIGH라 바로 ${VH} V에 연결된 것과 같다.`
              : rc
                ? ripple > 0.5
                  ? `필터의 시간 상수는 10 ms이고 PWM 주기는 ${formatSI(period, "s")}: 커패시터가 구형파를 평탄화하기엔 시간이 모자라 리플이 아직 ${formatSI(ripple, "V")}. 주파수를 높여 보세요.`
                  : `필터 후에는 ${fixed(vAvg, 2)} V 부근에서 안정되고, 리플은 ${formatSI(ripple, "V")}밖에 남지 않는다. 주파수가 높을수록 리플이 줄어든다: PWM에 RC를 더하면 간단한 DAC가 된다.`
                : `매 주기마다 ${formatSI(tOn, "s")}과 꺼짐 ${formatSI(period - tOn, "s")} 동안 켜져 있고, 충분히 빠르게 바뀌므로 눈에는 ${dutyPct}% 평균 밝기로 보인다.`}
      </LabNote>
    </Lab>
  )
}
