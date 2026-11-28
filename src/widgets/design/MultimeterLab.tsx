import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Battery, ControlField, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, Segmented, SliderField, Switch, SwitchField, Wire, clamp, fixed, formatSI, parallel, trace } from "@/lab"

/*
 * A 9 V battery, a switch and two series resistors (R2 = 2 · R1), with a
 * multimeter connected the right way for each measurement:
 *   voltage    meter (≈ 10 MΩ) across R2:    V = 9 V · (R2 ∥ 10 MΩ) / (R1 + R2 ∥ 10 MΩ)
 *   current    loop opened between R1 and R2, meter (≈ 10 Ω on the mA range) in series:  I = 9 V / (R1 + R2 + 10 Ω)
 *   resistance power off, meter across R2 (R1's other end floats, so it reads R2 alone)
 *
 * Canvas 340 × 196:
 *   battery (36, 115) rot 90: + (36, 85), − (36, 145)
 *   switch  (80, 50):  (50, 50) – (110, 50)
 *   R1      (150, 50): (120, 50) – (180, 50)
 *   R2      (210, 115) rot 90: (210, 85) – (210, 145)
 *   top-right corner (210, 50); bottom wire y = 180
 *   meter body 262..332 × 72..158; red jack (262, 128), black jack (262, 146)
 *   voltage / resistance: red lead → (244, 128) → (244, 66) → (210, 66); black lead → (236, 146) → (236, 164) → (210, 164)
 *   current: wire removed between (190, 50) and (210, 70);
 *            red lead (190, 50) → (250, 50) → (250, 128) → jack; black lead jack → (232, 146) → (232, 70) → (210, 70)
 */
const VB = 9
const R_VOLTMETER = 10e6
const R_AMMETER = 10
const RED = catVar("red")
const BLACK = "var(--foreground)"

type Mode = "v" | "a" | "ohm"

const errorText = (err: number) => (Math.abs(err) < 0.0005 ? "0.1% 미만" : `${fixed(err * 100, 1)}%`)

/** The three basic multimeter measurements, each with its correct hook-up and the meter's own loading. */
export function MultimeterLab() {
  const [mode, setMode] = React.useState<Mode>("v")
  const [on, setOn] = React.useState(true)
  const [r1, setR1] = React.useState(1000)
  const r2 = 2 * r1

  const r2Loaded = parallel(r2, R_VOLTMETER)
  // loop current with the meter connected
  const i = !on ? 0 : mode === "v" ? VB / (r1 + r2Loaded) : mode === "a" ? VB / (r1 + r2 + R_AMMETER) : VB / (r1 + r2)
  const ideal = on ? VB / (r1 + r2) : 0
  const reading = mode === "v" ? i * r2Loaded : mode === "a" ? i : r2
  const truth = mode === "v" ? ideal * r2 : mode === "a" ? ideal : r2
  const invalid = mode === "ohm" && on
  const err = truth > 0 ? (reading - truth) / truth : 0
  const unit = mode === "v" ? "V" : mode === "a" ? "A" : "Ω"
  const shown = invalid ? "무효" : formatSI(reading, unit)
  const modeName = mode === "v" ? "직류 전압 레인지" : mode === "a" ? "직류 전류 레인지" : "저항 레인지"
  // currents span five decades as R1 moves: map them to a visible dot speed on a log scale
  const flow = i > 0 ? clamp((Math.log10(i) + 7) / 5.5, 0.05, 1.2) : 0

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (mode === "ohm") {
    tone = on ? "bad" : "good"
    note = on
      ? "저항을 측정하기 전에 반드시 전원을 꺼야 합니다. 저항 레인지에서는 멀티미터가 스스로 작은 전류를 내보내 전압을 측정하고 그로부터 저항값을 계산합니다. 회로에 전원이 걸려 있으면 외부 전압이 측정값을 흐트러뜨리고 멀티미터를 망가뜨릴 수도 있습니다. 먼저 전원 스위치를 끄세요."
      : `전원을 껐습니다. 멀티미터가 작은 전류를 스스로 내보내 측정한 R2 = ${formatSI(r2, "Ω")}. 기판 위에서 저항을 측정할 때는 주의하세요. 측정되는 값은 그 저항과 병렬로 연결된 모든 경로를 합친 저항입니다.`
  } else if (!on) {
    note = mode === "v" ? "전원이 꺼져 회로에 전류가 흐르지 않으므로, R2 양단 전압은 0 V입니다." : "전원이 꺼져 회로에 전류가 흐르지 않으므로, 측정값은 0입니다."
  } else if (mode === "v") {
    tone = Math.abs(err) < 0.01 ? "good" : "warn"
    note =
      tone === "good"
        ? `전압계는 R2 양단에 병렬로 연결하고, 빨간 프로브는 전위가 높은 쪽에 댑니다. 멀티미터의 내부 저항은 약 10 MΩ으로, ${formatSI(r2, "Ω")} 보다 훨씬 커서 연결해도 회로를 거의 바꾸지 않으므로 측정값을 믿을 수 있습니다.`
        : `R2의 저항은 ${formatSI(r2, "Ω")}이며, 멀티미터의 10 MΩ 내부 저항과 이미 같은 크기입니다. 멀티미터를 연결하면 이 구간은 ${formatSI(r2Loaded, "Ω")}이 되어, 측정값이 실제 ${formatSI(truth, "V")} 보다 ${fixed(-err * 100, 1)}% 낮게 나옵니다. 높은 저항 회로의 전압을 측정할 때는 멀티미터도 하나의 저항이라는 점을 떠올리세요.`
  } else {
    tone = Math.abs(err) < 0.01 ? "good" : "warn"
    note =
      tone === "good"
        ? "회로를 R1과 R2 사이에서 끊고 멀티미터를 직렬로 끼웁니다. 전류는 빨간 프로브로 들어가 검은 프로브로 나와야 측정됩니다. 전류 레인지의 내부 저항은 매우 작아서(여기서는 10 Ω으로 가정) 회로에 거의 영향을 주지 않습니다."
        : `전류 레인지의 내부 저항은 약 10 Ω입니다. 직렬로 끼우면 회로 저항이 ${formatSI(r1 + r2, "Ω")} 에서 ${formatSI(r1 + r2 + R_AMMETER, "Ω")}로 바뀌어 전류가 ${fixed(-err * 100, 1)}% 줄어듭니다. 회로 자체의 저항이 작을수록 이 영향은 더 커집니다.`
  }

  return (
    <Lab
      title="멀티미터의 세 가지 연결법"
      hint="전압, 전류, 저항 측정으로 전환하며 프로브를 어디에 꽂아야 하는지 확인하세요. 그다음 R1을 메가옴 단위로 올려, 멀티미터 자체가 측정값에 주는 영향을 확인하세요."
      onReset={() => {
        setMode("v")
        setOn(true)
        setR1(1000)
      }}
    >
      <LabStage>
        <Schematic
          width={340}
          height={196}
          minScale={0.8}
          label={mode === "a" ? "건전지, 스위치, 직렬로 연결된 두 개의 저항으로 구성된 회로입니다. R1과 R2 사이에서 회로를 끊고, 멀티미터를 그 사이에 직렬로 끼워 전류를 측정합니다." : `건전지, 스위치, 직렬로 연결된 두 개의 저항으로 구성된 회로입니다. 멀티미터를 R2 양단에 병렬로 연결해 전압을 측정합니다.${mode === "v" ? "전압" : "저항"}`}
        >
          <Wire points={[[36, 85], [36, 50], [50, 50]]} current={flow} scale={1} />
          <Wire points={[[110, 50], [120, 50]]} current={flow} scale={1} />
          {mode === "a" ? (
            <>
              <Wire points={[[180, 50], [190, 50]]} current={flow} scale={1} />
              <Wire points={[[210, 70], [210, 85]]} current={flow} scale={1} />
              <Wire points={[[190, 50], [250, 50], [250, 128], [262, 128]]} current={flow} scale={1} color={RED} width={2} />
              <Wire points={[[262, 146], [232, 146], [232, 70], [210, 70]]} current={flow} scale={1} color={BLACK} width={2} />
              <Junction x={190} y={50} color={RED} />
              <Junction x={210} y={70} color={BLACK} />
              <Label x={186} y={40} anchor="start" muted>
                회로를 여기서 끊으세요
              </Label>
            </>
          ) : (
            <>
              <Wire points={[[180, 50], [210, 50], [210, 85]]} current={flow} scale={1} />
              <Wire points={[[262, 128], [244, 128], [244, 66], [210, 66]]} color={RED} width={2} />
              <Wire points={[[262, 146], [236, 146], [236, 164], [210, 164]]} color={BLACK} width={2} />
              <Junction x={210} y={66} color={RED} />
              <Junction x={210} y={164} color={BLACK} />
            </>
          )}
          <Wire points={[[210, 145], [210, 180], [36, 180], [36, 145]]} current={flow} scale={1} />
          <Battery x={36} y={115} rot={90} label="배터리" value="9 V" />
          <Switch x={80} y={50} closed={on} onClick={() => setOn((o) => !o)} label="전원 스위치" />
          <Resistor x={150} y={50} label="R1" value={formatSI(r1, "Ω")} />
          <Resistor x={210} y={115} rot={90} label="R2" value={formatSI(r2, "Ω")} labelSide="left" />
          {/* the multimeter: display, range, and the two jacks the leads plug into */}
          <Label x={297} y={64} muted>
            멀티미터
          </Label>
          <rect x={262} y={72} width={70} height={86} rx={5} fill="var(--background)" />
          <rect x={266} y={80} width={62} height={24} rx={2} fill="var(--sunken)" stroke="var(--input)" strokeWidth={1} />
          <Label x={297} y={97} weight={600} color={invalid ? "var(--destructive)" : undefined}>
            {shown}
          </Label>
          <Label x={297} y={119} size={12} muted>
            {modeName}
          </Label>
          <circle cx={262} cy={128} r={4} fill={RED} stroke="none" />
          <circle cx={262} cy={146} r={4} fill={BLACK} stroke="none" />
          <Label x={272} y={132.5} anchor="start" size={12} color={RED}>
            빨간 프로브
          </Label>
          <Label x={272} y={150.5} anchor="start" size={12}>
            검은 프로브
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="무엇을 측정할까">
          <Segmented aria-label="무엇을 측정할까" value={mode} onValueChange={setMode} options={[{ value: "v", label: "전압" }, { value: "a", label: "전류" }, { value: "ohm", label: "저항" }]} />
        </ControlField>
        <SwitchField label="전원 연결" hint="저항 측정 전에 끄세요" checked={on} onChange={setOn} />
        <SliderField label="R1의 저항값 (R2 = 2 × R1)" value={r1} onChange={setR1} min={100} max={10e6} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label={`미터에 표시된 값 (${modeName}）`} value={shown} color={mode === "v" ? trace.voltage : mode === "a" ? trace.current : undefined} />
        <Readout label="미터를 연결하지 않았을 때의 실제 값" value={formatSI(truth, unit)} />
        <Readout label="멀티미터로 인한 오차" value={invalid || truth <= 0 ? "—" : errorText(err)} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
