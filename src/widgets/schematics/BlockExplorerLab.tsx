import * as React from "react"
import { Bjt, Capacitor, Chip, ControlField, Crystal, Diode, Ground, Inductor, Junction, Lab, LabControls, LabStage, Label, Mosfet, Port, Rail, Resistor, Schematic, Select, Switch, Tex, Wire, chipPins, type ChipSpec } from "@/lab"

/*
 * Eight building blocks that turn up on nearly every board. Each one is a small
 * static schematic plus: what it is for, what goes wrong without it, typical values.
 */

/* ---------- "a pull-up node feeding one chip pin": reset, button input, battery divider ----------
 * Canvas 320 × 172.
 *   rail at (80, 30); upper part (80, 30…90), text left ending at x 64 (resistor) ; junction (80, 90)
 *   lower part (80, 90…150) → ground (80, 150), text left
 *   parallel part (150, 90…150) → ground (150, 150), text right from x ≈ 170; junction (150, 90)
 *   wire (80, 90)–(216, 90) to the chip pin; chip box 230…310 × 65…115, its title above at (270, 56)
 */
const PIN_CHIP = (pin: string): ChipSpec => ({ x: 270, y: 90, w: 80, h: 50, left: [pin] })

function PinNode({ rail, pin, upper, lower, parallel, title }: { rail: string; pin: string; upper: React.ReactNode; lower: React.ReactNode; parallel: React.ReactNode; title: string }) {
  const spec = PIN_CHIP(pin)
  const p = chipPins(spec)[pin]
  return (
    <>
      <Rail x={80} y={30} label={rail} />
      {upper}
      <Junction x={80} y={90} />
      {lower}
      <Ground x={80} y={150} />
      <Junction x={150} y={90} />
      {parallel}
      <Ground x={150} y={150} />
      <Wire points={[[80, 90], p]} />
      <Chip {...spec} />
      <Label x={270} y={56}>
        {title}
      </Label>
    </>
  )
}

interface Block {
  value: string
  label: string
  /** What the drawing shows, for screen readers. */
  alt: string
  width: number
  height: number
  draw: React.ReactNode
  why: React.ReactNode
  without: string
  values: [string, React.ReactNode][]
}

const BLOCKS: Block[] = [
  {
    value: "decouple",
    label: "디커플링 커패시터",
    alt: "칩의 VDD 핀에 3.3 V를 연결하고, 옆에 100 nF와 10 μF 커패시터 두 개를 GND로 병렬 연결",
    width: 330,
    height: 170,
    /*
     * rail (40, 40); bus (40, 40)–(280, 40)–(280, 56) to VDD; junctions (100, 40), (170, 40)
     * C2 10 μF at (100, 70) → ground (100, 100), text left ending at 80; C1 100 nF at (170, 70) → ground, text right from 190
     * chip box 240…320 × 70…130: VDD (280, 56), GND (280, 144) → ground
     */
    draw: (
      <>
        <Rail x={40} y={40} label="3V3" />
        <Wire points={[[40, 40], [280, 40], [280, 56]]} />
        <Junction x={100} y={40} />
        <Junction x={170} y={40} />
        <Capacitor x={100} y={70} rot={90} label="C2" value="10 μF" labelSide="left" />
        <Ground x={100} y={100} />
        <Capacitor x={170} y={70} rot={90} label="C1" value="100 nF" />
        <Ground x={170} y={100} />
        <Chip x={280} y={100} w={80} h={60} top={["VDD"]} bottom={["GND"]} label="U1" sub="칩" />
        <Ground x={280} y={144} />
      </>
    ),
    why: "칩 내부가 전환될 때 수 나노초 안에 큰 전류를 끌어가는데, 멀리 있는 레귤레이터는 제때 공급하지 못합니다. 전원 핀 옆에 붙은 커패시터가 먼저 전하를 메워 줍니다.",
    without: "전원 핀에 노이즈와 전압 강하가 생기면 프로그램이 오작동하고, 이유 없이 리셋되거나 ADC 측정값이 튑니다.",
    values: [
      ["작은 커패시터", "전원 핀마다 100 nF 하나, 핀에 바싹 붙여서"],
      ["큰 커패시터", "전원 그룹마다 10 μF 정도 하나"],
      ["종류", "X7R 또는 X5R 세라믹 커패시터"],
    ],
  },
  {
    value: "reset",
    label: "리셋 회로",
    alt: "3.3 V를 10 kΩ 저항을 거쳐 마이크로컨트롤러의 NRST 핀에 연결하고, NRST와 GND 사이에 100 nF 커패시터를 연결합니다. 커패시터 양단에는 리셋 버튼을 병렬로 답니다.",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="NRST"
        title="U1 마이크로컨트롤러"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Capacitor x={80} y={120} rot={90} label="C1" value="100 nF" labelSide="left" />}
        parallel={<Switch x={150} y={120} rot={90} label="SW1" value="리셋 버튼" />}
      />
    ),
    why: (
      <>
        전원을 켜면 커패시터가 0 V에서 충전되기 시작하여, NRST는 잠시 동안 낮은 상태를 유지합니다 (<Tex>{String.raw`\tau = RC = 1\,\mathrm{ms}`}</Tex>), 전원이 안정된 뒤에야 리셋이 해제됩니다. 버튼을 누르면 커패시터가 단락되어 수동 리셋이 됩니다.
      </>
    ),
    without: "전원 전압이 천천히 올라가면 칩이 전압이 충분하지 않은 상태에서 동작을 시작할 수 있어, 가끔 전원을 켜도 기동되지 않는 경우가 생깁니다.",
    values: [
      ["R", "10 kΩ (많은 마이크로컨트롤러는 내부 풀업이 있어 생략 가능)"],
      ["C", "100 nF"],
      ["주의", "51 계열 마이크로컨트롤러는 High 레벨 리셋입니다. 커패시터는 전원에, 저항은 GND에 연결하세요."],
    ],
  },
  {
    value: "crystal",
    label: "수정 발진 회로",
    alt: "8 MHz 수정 진동자를 마이크로컨트롤러의 OSC_IN과 OSC_OUT 사이에 연결하고, 양 끝에 각각 20 pF 커패시터를 GND로 연결합니다.",
    width: 320,
    height: 196,
    /*
     * chip box 80…240 × 30…70, pins OSC_IN (120, 84) and OSC_OUT (200, 84); title (160, 22)
     * crystal (160, 110): (130…190); wires pin → (x, 110) → crystal; junctions (120, 110), (200, 110)
     * C1 (120, 110…170) text left ending at 100; C2 (200, 110…170) text right from 220; grounds at y 170
     * crystal text below it (y 139 / 154), between the two capacitors
     */
    draw: (
      <>
        <Chip x={160} y={50} w={160} h={40} bottom={["OSC_IN", "OSC_OUT"]} pitch={80} />
        <Label x={160} y={22}>
          U1 마이크로컨트롤러
        </Label>
        <Wire points={[[120, 84], [120, 110], [130, 110]]} />
        <Wire points={[[200, 84], [200, 110], [190, 110]]} />
        <Junction x={120} y={110} />
        <Junction x={200} y={110} />
        <Crystal x={160} y={110} label="Y1" value="8 MHz" labelSide="bottom" />
        <Capacitor x={120} y={140} rot={90} label="C1" value="20 pF" labelSide="left" />
        <Capacitor x={200} y={140} rot={90} label="C2" value="20 pF" />
        <Ground x={120} y={170} />
        <Ground x={200} y={170} />
      </>
    ),
    why: "수정 진동자와 칩 내부의 반전 증폭기가 함께 발진기를 구성하며, 두 개의 부하 커패시터가 공칭 주파수에서 안정적으로 발진하도록 합니다.",
    without: "부하 커패시터가 맞지 않으면 주파수가 어긋나고, 기동이 느리거나 아예 발진하지 않을 수 있습니다. 외부 수정 진동자를 연결하지 않으면 칩 내부 RC 발진기를 쓸 수 있지만, 정밀도가 보통 1% 정도라 USB나 정밀 타이밍에는 부족합니다.",
    values: [
      ["수정 발진기", "8 MHz, 12 MHz가 흔함; 32.768 kHz는 실시간 시계용"],
      [
        "부하 커패시턴스",
        <>
          <Tex>{String.raw`C \approx 2 \times (C_L - C_s)`}</Tex>， 보통 10–22 pF
        </>,
      ],
      ["배치", "수정 진동자와 커패시터는 칩에 바싹 붙이고, 그 아래로는 다른 배선을 지나지 않게 합니다."],
    ],
  },
  {
    value: "button",
    label: "버튼 입력",
    alt: "3.3 V를 10 kΩ 풀업 저항을 거쳐 마이크로컨트롤러의 PA0 핀에 연결하고, PA0는 버튼을 거쳐 GND에 연결합니다. 버튼 양단에는 선택적으로 100 nF 커패시터를 병렬로 달 수 있습니다.",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="PA0"
        title="U1 마이크로컨트롤러"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Switch x={80} y={120} rot={90} label="SW1" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF 선택 사항" />}
      />
    ),
    why: "풀업 저항은 핀에 기본 High 레벨을 주고, 버튼을 누르면 핀이 GND에 연결되어 Low 레벨이 됩니다.",
    without: "핀이 떠 있으면 노이즈에 따라 값이 제멋대로 튑니다.",
    values: [
      ["풀업", "10 kΩ, 또는 칩의 내부 풀업을 활성화"],
      ["디바운스 커패시터", "선택 사항 100 nF, 소프트웨어에서도 여전히 디바운스 필요"],
      ["판독값", "놓으면 1을 읽고, 누르면 0을 읽음"],
    ],
  },
  {
    value: "reverse",
    label: "전원 역접속 방지",
    alt: "역접속 방지 방법 두 가지: 위쪽은 입력과 출력 사이에 쇼트키 다이오드를 직렬로 연결하고, 아래쪽은 P 채널 MOSFET을 연결하는데 드레인은 입력에, 소스는 출력에, 게이트는 접지에 연결하며, 바디 다이오드는 입력에서 출력 방향",
    width: 340,
    height: 222,
    /*
     * Option 1 (y 40): port VIN (30, 40) – D1 (130…190) – port VOUT (300, 40); D1 text below (y 66 / 81)
     * Option 2 (line y 150): MOSFET at (160, 164) rot 270: drain (130, 150), source (190, 150), gate (160, 194) → ground
     *   body diode drawn at (160, 120): anode (130, 120), cathode (190, 120), joined by (130, 150)–(130, 120) and (190, 120)–(190, 150)
     *   junctions (130, 150), (190, 150); Q1 text at x 205 (y 172 / 187), below the output wire
     * captions at (10, 16) and (10, 112)
     */
    draw: (
      <>
        <Label x={10} y={16} anchor="start" size={12} muted>
          방안 1: 쇼트키 다이오드 직렬 연결
        </Label>
        <Port x={30} y={40} label="VIN" side="top" />
        <Wire points={[[30, 40], [130, 40]]} />
        <Diode x={160} y={40} variant="schottky" label="D1" value="SS34" labelSide="bottom" />
        <Wire points={[[190, 40], [300, 40]]} />
        <Port x={300} y={40} label="VOUT" side="top" />

        <Label x={10} y={112} anchor="start" size={12} muted>
          방안 2: P-MOS
        </Label>
        <Port x={30} y={150} label="VIN" side="top" />
        <Wire points={[[30, 150], [130, 150]]} />
        <Mosfet x={160} y={164} rot={270} type="p" />
        <Diode x={160} y={120} label="바디 다이오드" />
        <Wire points={[[130, 150], [130, 120]]} />
        <Wire points={[[190, 120], [190, 150]]} />
        <Junction x={130} y={150} />
        <Junction x={190} y={150} />
        <Wire points={[[190, 150], [300, 150]]} />
        <Port x={300} y={150} label="VOUT" side="top" />
        <Ground x={160} y={194} />
        <Label x={205} y={172} anchor="start">
          Q1
        </Label>
        <Label x={205} y={187} anchor="start" muted>
          AO3401
        </Label>
      </>
    ),
    why: (
      <>
        전원이 거꾸로 연결되면 뒤쪽 회로를 차단합니다. 다이오드 직렬 연결이 가장 간단하며, P-MOS는 정상 연결 시 먼저 바디 다이오드가 도통되고, 게이트-소스 전압이 곧바로 소자를 켜서 전압 강하는 <Tex>{String.raw`I \times R_{DS(on)}`}</Tex>; 역접속 시 소자와 바디 다이오드 모두 도통되지 않습니다.
      </>
    ),
    without: "배터리나 어댑터를 거꾸로 꽂으면 칩과 전해 커패시터가 바로 망가집니다.",
    values: [
      ["다이오드", "SS34 쇼트키, 전압 강하 0.3–0.5 V"],
      ["P-MOS", "AO3401, 1 A일 때 전압 강하 약 0.05 V"],
      ["게이트", "입력이 게이트 내압(AO3401은 12 V)을 넘을 때는 게이트에 제너 다이오드와 저항을 추가"],
    ],
  },
  {
    value: "level",
    label: "레벨 변환",
    alt: "BSS138 양방향 레벨 변환: 소스는 3.3 V 측 신호에 연결하고 10 kΩ 풀업으로 3.3 V에 연결; 드레인은 5 V 측 신호에 연결하고 10 kΩ 풀업으로 5 V에 연결; 게이트는 3.3 V에 연결",
    width: 330,
    height: 156,
    /*
     * MOSFET at (170, 106) rot 90: gate (170, 76) up to the 3V3 rail at (170, 56); source (140, 120); drain (200, 120)
     * R1 (100, 60…120) from the 3V3 rail at (100, 60), text left ending at 84; R2 (240, 60…120) from the 5V rail, text right from 256
     * signal line y 120: port LV (40, 120) … (140, 120) and (200, 120) … port HV (300, 120); junctions (100, 120), (240, 120)
     * "Q1 BSS138" under the line at (170, 146)
     */
    draw: (
      <>
        <Rail x={100} y={60} label="3V3" />
        <Resistor x={100} y={90} rot={90} label="R1" value="10 kΩ" labelSide="left" />
        <Rail x={170} y={56} label="3V3" />
        <Wire points={[[170, 56], [170, 76]]} />
        <Mosfet x={170} y={106} rot={90} />
        <Rail x={240} y={60} label="5V" />
        <Resistor x={240} y={90} rot={90} label="R2" value="10 kΩ" />
        <Port x={40} y={120} label="LV" side="left" />
        <Wire points={[[40, 120], [140, 120]]} />
        <Junction x={100} y={120} />
        <Wire points={[[200, 120], [300, 120]]} />
        <Junction x={240} y={120} />
        <Port x={300} y={120} label="HV" side="right" />
        <Label x={170} y={146} muted>
          Q1 BSS138
        </Label>
      </>
    ),
    why: "양쪽 모두 풀업이 있습니다. 3.3 V 측이 Low로 내려가면 소자가 도통되어 5 V 측도 Low로 내려갑니다. 5 V 측이 Low로 내려가면 바디 다이오드가 먼저 3.3 V 측을 약 0.7 V까지 끌어내리고, 이어서 소자가 도통됩니다. 양쪽 모두 풀업되지 않은 경우 각각 자기 전압으로 풀업됩니다.",
    without: "5 V 소자의 High 레벨을 3.3 V 핀에 직접 넣으면 핀이 손상될 수 있고, 3.3 V의 High 레벨은 5 V 소자가 High로 인식하기에 부족할 수 있습니다.",
    values: [
      ["MOS 관", "BSS138 또는 2N7002"],
      ["풀업", "양쪽 각각 4.7–10 kΩ"],
      ["적합", "I²C처럼 오픈 드레인, 양방향 신호이며 수백 kHz 이내"],
    ],
  },
  {
    value: "divider",
    label: "배터리 전압 샘플링",
    alt: "배터리 전압을 100 kΩ 저항 두 개로 분압한 뒤 마이크로컨트롤러의 ADC 핀에 연결하고, ADC 핀과 접지 사이에 100 nF 커패시터를 병렬로 연결",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="VBAT"
        pin="ADC"
        title="U1 마이크로컨트롤러"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="100 kΩ" labelSide="left" />}
        lower={<Resistor x={80} y={120} rot={90} label="R2" value="100 kΩ" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF" />}
      />
    ),
    why: "마이크로컨트롤러의 ADC 측정 범위는 3.3 V까지이므로 4.2 V 리튬 배터리는 측정할 수 없습니다. 같은 저항 두 개로 전압을 절반으로 나누므로 배터리 전압은 읽은 값에 2를 곱한 것과 같습니다.",
    without: "그대로 연결하면 측정 범위를 벗어난 부분은 읽히지 않고, 핀이 손상될 수도 있습니다.",
    values: [
      [
        "저항",
        <>
          100 kΩ 두 개, 항상 전력 소모 <Tex>{String.raw`4.2\,\mathrm{V} / 200\,\mathrm{k\Omega} = 21\,\mathrm{\mu A}`}</Tex>
        </>,
      ],
      ["커패시터", "100 nF, ADC 샘플링 시 근처에서 전하를 공급"],
      ["환산", <Tex>{String.raw`V_{\mathrm{BAT}} = V_{\mathrm{ADC}} \times \frac{R_1 + R_2}{R_2}`}</Tex>],
    ],
  },
  {
    value: "relay",
    label: "릴레이 구동",
    alt: "마이크로컨트롤러 핀이 1 kΩ 저항을 거쳐 S8050 트랜지스터를 구동하며, 트랜지스터는 릴레이 코일과 접지 사이에 연결하고, 코일 양단에 역병렬로 플라이휠 다이오드를 연결",
    width: 280,
    height: 226,
    /*
     * rail 5V (160, 40); coil (160, 50…110) text right from 175; diode (100, 50…110) rot 270, cathode on top, text left ending at 83
     * wires (100, 50)–(160, 50), (100, 110)–(160, 110), (160, 110)–(160, 130); junctions (160, 50), (160, 110)
     * transistor at (146, 160): base (116, 160), collector (160, 130), emitter (160, 190) → ground (160, 200)
     * base resistor (56…116, y 160), text above; port GPIO (50, 160)
     */
    draw: (
      <>
        <Rail x={160} y={40} label="5V" />
        <Wire points={[[160, 40], [160, 50]]} />
        <Wire points={[[100, 50], [160, 50]]} />
        <Wire points={[[100, 110], [160, 110]]} />
        <Wire points={[[160, 110], [160, 130]]} />
        <Wire points={[[160, 190], [160, 200]]} />
        <Wire points={[[50, 160], [56, 160]]} />
        <Junction x={160} y={50} />
        <Junction x={160} y={110} />
        <Inductor x={160} y={80} rot={90} label="K1" value="릴레이 코일" />
        <Diode x={100} y={80} rot={270} label="D1" value="1N4148" labelSide="left" />
        <Bjt x={146} y={160} label="Q1" value="S8050" />
        <Resistor x={86} y={160} label="R1" value="1 kΩ" />
        <Port x={50} y={160} label="GPIO" side="left" />
        <Ground x={160} y={200} />
      </>
    ),
    why: "핀은 몇 mA만 공급할 수 있지만 릴레이 코일에는 수십 mA가 필요합니다. 핀은 저항을 거쳐 트랜지스터를 구동하고, 트랜지스터가 코일을 스위칭합니다.",
    without: "핀에 코일을 직접 연결하면 구동하지 못하고 손상될 수도 있으며, 플라이휠 다이오드가 없으면 차단 순간 코일에서 발생하는 역방향 고전압이 트랜지스터를 파괴합니다.",
    values: [
      ["트랜지스터", "S8050 또는 AO3400 같은 MOSFET"],
      ["베이스 저항", "1 kΩ"],
      ["플라이휠 다이오드", "1N4148 또는 1N4007, 음극은 전원에 연결"],
    ],
  },
]

/** Pick a common building block: see its schematic, why it is there, what breaks without it, and typical values. */
export function BlockExplorerLab() {
  const [value, setValue] = React.useState(BLOCKS[0].value)
  const block = BLOCKS.find((b) => b.value === value) ?? BLOCKS[0]
  return (
    <Lab title="단위 회로 도감" hint="드롭다운에서 단위 회로를 하나 골라 그 모습, 필요한 이유, 일반적으로 사용하는 값을 확인하세요." onReset={() => setValue(BLOCKS[0].value)}>
      <LabControls columns={1}>
        <ControlField label="단위 회로">
          <Select aria-label="단위 회로" className="w-full max-w-64" value={value} onValueChange={setValue} options={BLOCKS.map((b) => ({ value: b.value, label: b.label }))} />
        </ControlField>
      </LabControls>
      <LabStage>
        <Schematic width={block.width} height={block.height} label={block.alt}>
          {block.draw}
        </Schematic>
      </LabStage>
      <div aria-live="polite" className="grid gap-x-8 gap-y-3 px-4 py-3 text-small @xl:grid-cols-2">
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-caption text-faint-foreground">필요한 이유</dt>
            <dd className="mt-0.5">{block.why}</dd>
          </div>
          <div>
            <dt className="text-caption text-faint-foreground">없으면 어떻게 되나</dt>
            <dd className="mt-0.5 text-warning">{block.without}</dd>
          </div>
        </dl>
        <div>
          <p className="text-caption text-faint-foreground">전형적인 값</p>
          <dl className="mt-1 divide-y">
            {block.values.map(([k, v]) => (
              <div key={k} className="flex gap-3 py-1.5">
                <dt className="w-20 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Lab>
  )
}
