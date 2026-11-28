import * as React from "react"
import { Arrow, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Tex, fixed, formatSI, percent, sig, tex, trace } from "@/lab"

/** LM35: 10 mV per °C, 0 V at 0 °C. */
const SENSITIVITY = 0.01
/** ADC reference: the highest voltage it can tell apart. */
const VREF = 3.3
/** The range this thermometer is supposed to cover. */
const T_FULL = 100

/**
 * One signal chain, stage by stage: temperature → LM35 (10 mV/°C) → amplifier → ADC.
 * Shows how gain and bit count set "how many °C is one LSB", and what clipping costs.
 */
export function SensorChainLab() {
  const [temp, setTemp] = React.useState(25)
  const [gain, setGain] = React.useState(1)
  const [bits, setBits] = React.useState(12)

  const vSensor = temp * SENSITIVITY
  const vIdeal = vSensor * gain
  const vAdc = Math.min(VREF, vIdeal)
  const clipped = vIdeal > VREF * 1.0005
  const levels = 2 ** bits
  const lsb = VREF / levels
  const code = Math.min(levels - 1, Math.floor(vAdc / lsb + 1e-9))
  const degPerLsb = lsb / (SENSITIVITY * gain)
  // the temperature at which the amplified signal reaches the top of the ADC
  const tClip = VREF / (SENSITIVITY * gain)
  const vFull = T_FULL * SENSITIVITY * gain
  const willClip = vFull > VREF * 1.0005
  const used = Math.min(1, vFull / VREF)

  const tone = clipped ? "bad" : willClip ? "warn" : used >= 0.7 ? "good" : "neutral"
  const note = clipped
    ? `증폭 후 본래 값은 ${formatSI(vIdeal, "V")}, 하지만 ADC 최대 입력은 3.3 V뿐이어서 읽값이 ${levels - 1} 에 고정되고, ${fixed(tClip, 0)} °C 이상의 온도는 모두 같은 값으로 읽힙니다. 이것이 포화입니다.`
    : willClip
      ? `지금은 문제없지만 온도가 ${fixed(tClip, 0)} °C를 넘으면 포화되어 0–100 °C 중 상반부를 읽을 수 없습니다. 증폭 배율을 3.3배 이하로 낮춰야 합니다.`
      : used >= 0.7
        ? `0–100 °C가 ADC 측정 범위의 ${percent(used)}，포화되지 않았습니다. 지금 판독값이 1칸 오를 때마다 나타내는 온도는 ${sig(degPerLsb, 2)} °C。`
        : `100 °C일 때 증폭 후에도 ${formatSI(vFull, "V")}뿐이고, ADC 측정 범위의 ${percent(used)}만 쓰여서, 나머지 코드는 비어 있습니다. 증폭률을 높이면 눈금 한 칸이 나타내는 온도가 줄어듭니다.`

  return (
    <Lab
      title="신호 체인 실험대"
      hint="온도는 먼저 전압으로 바뀌고, 증폭 후 디지털 값으로 바뀝니다. 증폭률과 ADC 비트 수를 조절해 판독값 한 칸이 몇 도인지 확인하세요. 이어서 증폭률을 높여 포화되는 모습을 관찰하세요."
      onReset={() => {
        setTemp(25)
        setGain(1)
        setBits(12)
      }}
    >
      <LabStage>
        <div className="grid gap-4">
          {/*
            Layout (340 × 110). Blocks sit on y = 32…82, signal line at y = 57.
            sensor box x 14…84 · amplifier triangle x 148…198 · ADC box x 256…326
            row above (y 22): what each block is; row below (y 101): its live value.
          */}
          <Schematic width={340} height={110} label="신호 체인: 온도가 LM35를 거쳐 전압으로 바뀌고, 증폭된 뒤 ADC로 들어갑니다">
            <Label x={49} y={22} size={12} muted>
              센서
            </Label>
            <Label x={173} y={22} size={12} muted>
              증폭
            </Label>
            <Label x={291} y={22} size={12} muted>
              아날로그-디지털 변환
            </Label>

            <rect x={14} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={49} y={54} weight={600}>
              LM35
            </Label>
            <Label x={49} y={71} size={12} muted>
              10 mV/°C
            </Label>

            <Arrow from={[84, 57]} to={[148, 57]} color="var(--foreground)" />
            <Label x={116} y={48} color={trace.voltage}>
              {formatSI(vSensor, "V")}
            </Label>

            <path d="M148 32V82L198 57Z" fill="var(--background)" />

            <Arrow from={[198, 57]} to={[256, 57]} color="var(--foreground)" />
            <Label x={227} y={48} color={clipped ? trace.power : trace.voltage}>
              {formatSI(vAdc, "V")}
            </Label>

            <rect x={256} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={291} y={54} weight={600}>
              ADC
            </Label>
            <Label x={291} y={71} size={12} muted>
              {bits} 비트
            </Label>

            <Label x={49} y={101}>{temp} °C</Label>
            <Label x={173} y={101}>×{sig(gain)}</Label>
            <Label x={291} y={101} color={clipped ? trace.power : undefined}>
              판독값 {code}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: T_FULL, label: "온도 (°C)" }}
            y={{ min: 0, max: 4, label: "전압 (V)" }}
            series={[
              { fn: () => VREF, label: "ADC 상한 3.3 V", color: trace.ref, dashed: true },
              { fn: (t) => t * SENSITIVITY, label: "센서 출력", color: trace.second, dashed: true },
              { fn: (t) => Math.min(VREF, t * SENSITIVITY * gain), label: "증폭 후(ADC 입력)", color: trace.voltage },
            ]}
            markers={[{ x: temp, y: vAdc, label: formatSI(vAdc, "V"), color: clipped ? trace.power : trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="온도" value={temp} onChange={setTemp} min={0} max={T_FULL} step={1} format={(v) => `${v} °C`} />
        <SliderField label="증폭률" value={gain} onChange={setGain} min={1} max={10} step={0.1} format={(v) => `${sig(v)} 배`} color={trace.voltage} />
        <SliderField label="ADC 비트 수" value={bits} onChange={setBits} min={8} max={16} step={2} format={(v) => `${v} 비트`} />
      </LabControls>
      <LabReadouts>
        <Readout label="센서 출력" value={formatSI(vSensor, "V")} color={trace.second} />
        <Readout label="증폭 후" value={formatSI(vAdc, "V")} color={trace.voltage} sub={clipped ? "포화됨" : undefined} />
        <Readout label="ADC 판독값" value={String(code)} sub={`최대 ${levels - 1}`} />
        <Readout label="1칸(1 LSB)이 나타내는 값" value={`${sig(degPerLsb, 2)} °C`} sub={<Tex>{String.raw`${tex.si(lsb, "V")} / ${tex.num(sig(SENSITIVITY * gain * 1000))}\,\mathrm{mV/{}^{\circ}C}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
