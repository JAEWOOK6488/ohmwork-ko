import * as React from "react"
import { Battery, Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, clamp, fixed, formatSI, percent, trace, useFrame } from "@/lab"

const VS = 12
/** The fuse's rated current: what it carries forever. */
const RATED = 2
/** Below this the element never gets hot enough to melt (a little above the rating, as on real fuses). */
const MIN_FUSING = 1.25 * RATED
/** Thermal time constant of the fuse element, seconds. */
const TAU_FUSE = 3
/** The most this wire can carry continuously before its insulation overheats. */
const WIRE_LIMIT = 5
/** The wire is much heavier than the fuse element, so it warms more slowly. */
const TAU_WIRE = 6

const INITIAL = { heat: 0, wire: 0, blown: false }

/**
 * A fuse between the supply and a load that can be made to draw too much.
 * Model: element and wire are each one thermal mass heated by I²R, so their
 * temperature rise follows dθ/dt = ((I / Ilimit)² − θ) / τ, with θ = 1 the
 * melting point of the element (or the limit of the wire's insulation).
 * From cold the fuse opens after t = −τ·ln(1 − (Imin / I)²): the more current, the sooner.
 */
export function FuseLab() {
  const [load, setLoad] = React.useState(1.5)
  const [fitted, setFitted] = React.useState(true)
  const [sim, setSim] = React.useState(INITIAL)

  const open = fitted && sim.blown
  const i = open ? 0 : load
  const heatTarget = fitted ? (i / MIN_FUSING) ** 2 : 0
  const wireTarget = (i / WIRE_LIMIT) ** 2
  const moving = Math.abs(sim.heat - heatTarget) > 1e-3 || Math.abs(sim.wire - wireTarget) > 1e-3
  useFrame((dt) => {
    setSim((s) => {
      const heat = s.heat + (heatTarget - s.heat) * (1 - Math.exp(-dt / TAU_FUSE))
      const wire = s.wire + (wireTarget - s.wire) * (1 - Math.exp(-dt / TAU_WIRE))
      return { heat, wire, blown: s.blown || (fitted && heat >= 1) }
    })
  }, moving)

  const willBlow = load > MIN_FUSING
  const blowTime = willBlow ? -TAU_FUSE * Math.log(1 - (MIN_FUSING / load) ** 2) : Infinity
  const blowText = blowTime < 1 ? `약 ${fixed(blowTime, 2)} s` : `약 ${fixed(blowTime, 1)} s`
  const wireHot = sim.wire >= 1
  const glow = clamp(sim.heat, 0, 1)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (!fitted) {
    if (load > WIRE_LIMIT) {
      tone = "bad"
      note = `퓨즈를 달지 않았고, ${formatSI(load, "A")} 이 도선이 장기간 견딜 수 있는 ${WIRE_LIMIT} A를 넘었습니다: 도선이 점점 뜨거워지고, 절연피복이 연화되어 연기가 나며, 이대로 가면 화재로 이어집니다. 퓨즈가 막으려는 것이 바로 이것입니다.`
    } else {
      tone = "warn"
      note = "퓨즈를 달지 않았습니다. 현재 전류는 도선이 아직 견딜 수 있지만, 부하가 단락되면 전류를 차단할 장치가 전혀 없습니다."
    }
  } else if (sim.blown) {
    tone = "warn"
    note =
      load > RATED
        ? `퓨즈가 끊어져 전류가 0이 됩니다: 퓨즈가 스스로를 희생해 도선과 전원을 보호합니다. 부하는 여전히 ${formatSI(load, "A")}, 고장을 해결하지 않고 새 퓨즈로 교체하면 새 퓨즈도 다시 끊어집니다.`
        : "퓨즈가 이미 끊어졌고 전류는 0입니다. 부하 전류가 정격값 이내로 돌아왔으니 이제 퓨즈를 교체할 수 있습니다."
  } else if (load <= RATED) {
    note = `부하 전류 ${formatSI(load, "A")} 정격값을 넘지 않았습니다 ${RATED} A. 퓨즈는 계속 통전되어도 끊어지지 않습니다.`
  } else if (!willBlow) {
    tone = "warn"
    note = "전류가 정격값을 넘었지만 아직 용단점에 이르지 않았습니다: 퓨즈가 뜨거워지지만 계속 끊어지지 않을 수도 있습니다. 퓨즈는 정밀한 전류 제한기가 아니며, 정격값 부근에서는 반응이 매우 느립니다."
  } else {
    tone = "warn"
    note = `전류가 정격값의 ${fixed(load / RATED, 1)} 배이며, 퓨즈가 가열되고 있으며, 차가운 상태부터 계산하면${blowText} 후에 끊어집니다. 전류가 클수록 더 빨리 끊어집니다.`
  }

  return (
    <Lab
      title="퓨즈 실험대"
      hint="부하 전류를 끌어올려 퓨즈의 정격값을 넘깁니다. 끊어진 뒤에는 퓨즈를 달지 않으면 어떻게 되는지도 한번 시험해 보세요."
      onReset={() => {
        setLoad(1.5)
        setFitted(true)
        setSim(INITIAL)
      }}
    >
      <LabStage>
        {/*
          Battery (40,100) vertical: + (40,70), − (40,130). Fuse centred (130,40): (100,40) – (160,40).
          Load (250,100) vertical: (250,70) – (250,130). Bottom rail y = 160.
        */}
        <Schematic width={300} height={186} label={`12 V 전원이 ${fitted ? `한 개의 ${RATED} A 퓨즈를 거쳐` : "도선 한 토막"}부하에 전력을 공급`}>
          {/* the wire warming up */}
          <path d="M40 70V40H100M160 40H250V70M250 130V160H40V130" stroke={trace.power} strokeWidth={7} opacity={clamp((sim.wire - 0.25) / 0.75, 0, 1) * 0.55} />
          <Wire points={[[40, 70], [40, 40], [100, 40]]} current={i} scale={5} />
          <Wire points={[[160, 40], [250, 40], [250, 70]]} current={i} scale={5} />
          <Wire points={[[250, 130], [250, 160], [40, 160], [40, 130]]} current={i} scale={5} />
          <Battery x={40} y={100} rot={90} label={`${VS} V`} />
          <Resistor x={250} y={100} rot={90} label="부하" value={formatSI(VS / load, "Ω")} labelSide="left" />
          {!fitted ? (
            <path d="M100 40H160" />
          ) : open ? (
            <>
              <path d="M100 40H123l2.5 4M160 40H137l-2.5 4" />
              <rect x={114} y={33} width={32} height={14} rx={3} />
              <Label x={130} y={66} color={trace.power}>
                끊어짐
              </Label>
            </>
          ) : (
            <>
              <path d="M100 40H160" />
              <path d="M116 40H144" stroke={trace.power} strokeWidth={3.5} opacity={glow} />
              <rect x={114} y={33} width={32} height={14} rx={3} />
            </>
          )}
          <Label x={130} y={20}>
            {fitted ? `퓨즈 ${RATED} A` : "퓨즈 미장착"}
          </Label>
          <Label x={145} y={150} color={trace.current}>
            I = {formatSI(i, "A")}
          </Label>
          <Label x={145} y={179} muted>
            도선이 장기간 견딜 수 있는 최대 {WIRE_LIMIT} A
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="부하 전류" value={load} onChange={setLoad} min={0.5} max={10} step={0.1} unit="A" color={trace.current} />
        <SwitchField
          label="퓨즈 장착"
          hint="끄기 = 도선으로 직접 단락"
          checked={fitted}
          onChange={(on) => {
            setFitted(on)
            // switching it back on fits a fresh fuse
            if (on) setSim((s) => ({ ...s, heat: 0, blown: false }))
          }}
        />
        <ControlField label="끊어진 후">
          <Button disabled={!open} onClick={() => setSim((s) => ({ ...s, heat: 0, blown: false }))}>
            퓨즈 교체
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="실제 전류" value={formatSI(i, "A")} color={trace.current} />
        <Readout label="퓨즈" value={!fitted ? "미장착" : sim.blown ? "끊어짐" : "정상"} sub={fitted && !sim.blown ? `퓨즈 온도 상승 ${percent(glow)}, 100%에서 끊어짐` : undefined} />
        <Readout label="이 전류에서 얼마나 빨리 끊어지는지" value={!fitted ? "—" : willBlow ? blowText : "끊어지지 않음"} />
        <Readout label="도선 온도 상승" value={percent(sim.wire)} color={trace.power} sub={wireHot ? "상한 초과, 과열" : "100%가 상한"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
