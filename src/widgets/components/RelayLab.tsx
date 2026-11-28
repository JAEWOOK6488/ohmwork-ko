import * as React from "react"
import {
  Battery,
  ControlField,
  Inductor,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Lamp,
  Readout,
  Schematic,
  Segmented,
  Switch,
  SwitchField,
  Wire,
  formatSI,
  prefersReducedMotion,
  trace,
  useFrame,
} from "@/lab"

/** A common 5 V PCB relay: about 70 Ω of coil, so roughly 71 mA to hold it in. */
const V_COIL = 5
const R_COIL = 70
/** The load: a 12 V, 12 W lamp on its own supply. */
const V_LOAD = 12
const R_LAMP = 12
/** Seconds the armature takes to swing across (slowed down so it can be seen; a real one needs a few milliseconds). */
const TRAVEL = 0.12

type Contact = "no" | "nc"

/**
 * A relay as two separate circuits: a 5 V loop that energises the coil, and a
 * 12 V loop switched by the contacts. Nothing but the magnetic pull on the
 * armature links them.
 */
export function RelayLab() {
  const [pressed, setPressed] = React.useState(false)
  const [contact, setContact] = React.useState<Contact>("no")
  /** Armature position: 0 resting on the normally-closed contact, 1 pulled onto the normally-open one. */
  const [pos, setPos] = React.useState(0)
  const target = pressed ? 1 : 0
  useFrame((dt) => setPos((p) => (target > p ? Math.min(target, p + dt / TRAVEL) : Math.max(target, p - dt / TRAVEL))), pos !== target)

  const press = (on: boolean) => {
    setPressed(on)
    if (prefersReducedMotion()) setPos(on ? 1 : 0)
  }

  const iCoil = pressed ? V_COIL / R_COIL : 0
  // the armature only conducts while it actually rests on the contact the lamp is wired to
  const made = contact === "no" ? pos >= 1 : pos <= 0
  const iLoad = made ? V_LOAD / R_LAMP : 0
  const tipX = 185 - 30 * pos
  // where the armature crosses y = 100, for the dashed "mechanical link" from the coil
  const linkX = 178.2 - 16.5 * pos

  return (
    <Lab
      title="릴레이: 작은 전류로 큰 부하를 제어"
      hint="버튼을 누른 채로 코일에 전원을 공급해 아마추어가 어떻게 움직이는지 보세요. 그다음 램프를 상시 닫힘 접점에 연결해 보세요."
      onReset={() => {
        setPressed(false)
        setContact("no")
        setPos(0)
      }}
    >
      <LabStage>
        {/*
          Control loop (left): battery (30,110) + (30,80) − (30,140); push-button (70,40) from (40,40) to (100,40);
          coil (115,100) vertical from (115,70) to (115,130); bottom rail y = 170.
          Load loop (right): armature pivot (170,130); contacts 常开 (154,73) and 常闭 (186,73);
          lamp (225,40) from (195,40) to (255,40); battery (270,110) + (270,80) − (270,140).
          The two loops share no wire: the left one ends at x = 115, the right one starts at x = 154.
        */}
        <Schematic width={300} height={185} label="왼쪽은 5 V 전원, 버튼, 릴레이 코일로 이루어진 제어 회로이고, 오른쪽은 12 V 전원, 램프, 릴레이 접점으로 이루어진 피제어 회로입니다. 두 회로 사이에는 배선이 연결되어 있지 않습니다.">
          <rect x={100} y={50} width={120} height={96} rx={4} stroke="var(--muted-foreground)" strokeWidth={1.25} strokeDasharray="4 4" />
          <Label x={140} y={161} muted>
            릴레이
          </Label>

          {/* control loop */}
          <Wire points={[[30, 80], [30, 40], [40, 40]]} current={iCoil} />
          <Wire points={[[100, 40], [115, 40], [115, 70]]} current={iCoil} />
          <Wire points={[[115, 130], [115, 170], [30, 170], [30, 140]]} current={iCoil} />
          <Battery x={30} y={110} rot={90} label={`${V_COIL} V`} />
          <Switch x={70} y={40} closed={pressed} onClick={() => press(!pressed)} ariaLabel={pressed ? "버튼 놓기" : "버튼 누르기"} />
          <Label x={70} y={18}>
            버튼
          </Label>
          <Inductor x={115} y={100} rot={90} core color={pressed ? trace.current : undefined} />
          <Label x={131} y={127} anchor="start" muted>
            코일
          </Label>
          {/* the pull on the armature: the only link between the two sides */}
          <path d={`M130 100H${(linkX - 4).toFixed(1)}`} stroke={pressed ? trace.current : "var(--muted-foreground)"} strokeWidth={1.25} strokeDasharray="3 4" />

          {/* load loop */}
          <Wire points={[[270, 80], [270, 40], [255, 40]]} current={iLoad} />
          <Wire points={contact === "no" ? [[195, 40], [154, 40], [154, 70.5]] : [[195, 40], [186, 40], [186, 70.5]]} current={iLoad} />
          <path d={contact === "no" ? "M186 70.5V60" : "M154 70.5V60"} opacity={0.4} />
          <Wire points={[[tipX, 75.4], [170, 127.5]]} current={iLoad} width={2.5} />
          <Wire points={[[170, 132.5], [170, 170], [270, 170], [270, 140]]} current={iLoad} />
          <circle cx={154} cy={73} r={2.5} opacity={contact === "no" ? 1 : 0.4} />
          <circle cx={186} cy={73} r={2.5} opacity={contact === "nc" ? 1 : 0.4} />
          <circle cx={170} cy={130} r={2.5} />
          <Lamp x={225} y={40} brightness={made ? 1 : 0} label="램프" />
          <Battery x={270} y={110} rot={90} label={`${V_LOAD} V`} labelSide="left" />
          <Label x={149} y={66} anchor="end" muted={contact !== "no"}>
            상시 열림
          </Label>
          <Label x={191} y={66} anchor="start" muted={contact !== "nc"}>
            상시 닫힘
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <SwitchField label="버튼 누른 상태" hint="코일에 전원 공급" checked={pressed} onChange={press} />
        <ControlField label="램프 연결 위치">
          <Segmented
            aria-label="램프를 어느 접점에 연결할까요"
            value={contact}
            onValueChange={setContact}
            options={[
              { value: "no", label: "상시 열림 접점" },
              { value: "nc", label: "상시 닫힘 접점" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="코일 전류 (제어 측)" value={formatSI(iCoil, "A")} color={trace.current} />
        <Readout label="아마추어" value={pressed ? "흡착" : "복귀"} />
        <Readout label="램프 전류 (부하 측)" value={formatSI(iLoad, "A")} color={trace.current} sub={made ? "램프 켜짐" : "램프 꺼짐"} />
      </LabReadouts>
      <LabNote tone={made ? "good" : "neutral"}>
        {contact === "no"
          ? pressed
            ? `버튼을 누르면: 코일에 약 ${formatSI(V_COIL / R_COIL, "A", 2)}, 자력이 아마추어를 끌어당겨 상시 열림 접점이 닫히고, ${V_LOAD} V 회로가 연결되어 램프에 흐르는 전류는 ${formatSI(V_LOAD / R_LAMP, "A")}입니다. 두 회로 사이에는 배선이 하나도 연결되어 있지 않습니다.`
            : "버튼을 놓으면: 코일에 전원이 없으므로 스프링이 아마추어를 상시 닫힘 쪽으로 되돌리고, 상시 열림 접점이 열려 램프가 꺼집니다."
          : pressed
            ? "버튼을 누르면: 아마추어가 끌려가 상시 닫힘 접점에서 떨어지고, 램프가 꺼집니다. 상시 닫힘이란 “평소에는 연결되어 있다가 코일에 전원이 들어오면 끊어진다”는 뜻입니다."
            : "코일에 전원이 없을 때는 아마추어가 상시 닫힘 접점에 붙어 있어 램프가 계속 켜져 있습니다. 제어 회로가 꺼져도 부하를 계속 연결해 두어야 하는 경우에 사용합니다."}
      </LabNote>
    </Lab>
  )
}
