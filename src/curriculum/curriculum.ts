import type { LucideIcon } from "lucide-react"
import { Activity, AudioWaveform, BatteryCharging, Binary, CircuitBoard, Cpu, RadioTower, ScanSearch, Shapes, Thermometer, Triangle, Zap } from "lucide-react"

/*
 * The whole course in one place: stages → chapters → lessons, in learning
 * order. A lesson's text lives in src/content/<chapter id>/<lesson slug>.mdx;
 * everything the site needs to list, link and search it lives here.
 */

export type Level = "입문" | "기초" | "심화"

export interface LessonMeta {
  slug: string
  title: string
  /** One sentence: what you will be able to do after this lesson. */
  summary: string
  level: Level
  /** Honest reading + playing time. */
  minutes: number
  /** Extra search terms: English names, abbreviations, part numbers. */
  keywords?: string[]
}

export interface Chapter {
  id: string
  title: string
  summary: string
  icon: LucideIcon
  lessons: LessonMeta[]
}

export interface Stage {
  id: string
  title: string
  summary: string
  chapters: Chapter[]
}

export const STAGES: Stage[] = [
  {
    id: "foundations",
    title: "1단계 · 회로 기초",
    summary: "기초부터 시작합니다: 전기란 무엇인지, 회로는 어떻게 계산하는지, 가장 흔한 부품은 어떻게 쓰는지 알아봅니다.",
    chapters: [
      {
        id: "basics",
        title: "전기의 기초",
        summary: "전압, 전류, 저항과 이들을 연결하는 몇 가지 법칙.",
        icon: Zap,
        lessons: [
          { slug: "voltage-current-resistance", title: "전압·전류·저항", summary: "물의 흐름에 비유해 회로의 기본 세 가지 양을 이해합니다.", level: "입문", minutes: 10, keywords: ["voltage", "current", "resistance", "볼트", "암페어", "옴"] },
          { slug: "ohms-law", title: "옴의 법칙", summary: "두 양만 알면 나머지 하나를 계산할 수 있습니다.", level: "입문", minutes: 8, keywords: ["ohm's law", "V=IR", "전압-전류 특성"] },
          { slug: "power-energy", title: "전력과 에너지", summary: "부품이 발생시키는 열과 배터리가 버티는 시간을 계산합니다.", level: "입문", minutes: 8, keywords: ["power", "energy", "와트", "줄", "mAh", "사용 시간"] },
          { slug: "series-parallel", title: "직렬과 병렬", summary: "가장 기본적인 두 가지 연결 방식을 이해하고 등가 저항을 계산합니다.", level: "입문", minutes: 10, keywords: ["series", "parallel", "등가 저항"] },
          { slug: "voltage-divider", title: "분압 회로와 키르히호프 법칙", summary: "저항 두 개로 원하는 전압을 얻고 회로 방정식을 세우는 법을 배웁니다.", level: "기초", minutes: 12, keywords: ["voltage divider", "KVL", "KCL", "kirchhoff", "부하 효과"] },
        ],
      },
      {
        id: "components",
        title: "기본 부품",
        summary: "저항, 커패시터, 인덕터와 여러 스위치: 종류를 알고 고르는 법을 익힙니다.",
        icon: Shapes,
        lessons: [
          { slug: "resistors", title: "저항기", summary: "색띠를 읽고, 패키지를 식별하고, 저항값과 정격 전력을 고릅니다.", level: "입문", minutes: 10, keywords: ["resistor", "색띠", "E24", "0603", "칩 부품", "풀업"] },
          { slug: "capacitors", title: "커패시터", summary: "충방전과 시간 상수를 이해하고, 디커플링 커패시터가 왜 곳곳에 쓰이는지 알아봅니다.", level: "기초", minutes: 12, keywords: ["capacitor", "RC", "시간 상수", "디커플링", "전해 커패시터", "MLCC"] },
          { slug: "inductors", title: "인덕터", summary: "전류는 갑자기 변할 수 없습니다: 인덕터의 에너지 저장, 환류, 역기전력.", level: "기초", minutes: 10, keywords: ["inductor", "RL", "플라이휠 다이오드", "페라이트 비드", "변압기"] },
          { slug: "switches-relays", title: "스위치·릴레이·보호 소자", summary: "버튼, 릴레이, 퓨즈, TVS를 알아보고 각각 무엇을 보호하는지 알아봅니다.", level: "입문", minutes: 8, keywords: ["switch", "relay", "fuse", "TVS", "버튼", "채터링 제거", "복구형 퓨즈"] },
        ],
      },
      {
        id: "ac-signals",
        title: "교류와 신호",
        summary: "전압이 시간에 따라 변하면 회로에는 주파수라는 차원이 더해집니다.",
        icon: AudioWaveform,
        lessons: [
          { slug: "waveforms", title: "파형과 주요 특성", summary: "진폭, 주파수, 위상, 실효값, 듀티비를 읽는 법을 익힙니다.", level: "기초", minutes: 10, keywords: ["waveform", "sine", "RMS", "실효값", "피크-피크 값", "주기", "위상"] },
          { slug: "impedance", title: "용량 리액턴스·유도 리액턴스·임피던스", summary: "커패시터와 인덕터는 주파수에 따라 서로 다른 “저항”을 가집니다.", level: "기초", minutes: 12, keywords: ["impedance", "reactance", "페이저", "phasor"] },
          { slug: "rc-filters", title: "RC 필터", summary: "저항 하나와 커패시터 하나로 원하는 주파수만 남깁니다.", level: "기초", minutes: 12, keywords: ["low pass", "high pass", "차단 주파수", "보드 선도", "bode", "저역 통과", "고역 통과"] },
          { slug: "resonance", title: "LC 공진", summary: "인덕터와 커패시터가 에너지를 주고받으며 특정 주파수에서 공진합니다.", level: "심화", minutes: 10, keywords: ["resonance", "RLC", "Q 값", "품질 계수", "대역 통과", "공진 주파수"] },
          { slug: "spectrum", title: "스펙트럼과 데시벨", summary: "모든 파형은 사인파의 중첩이며, 크기는 dB로 나타낸다.", level: "심화", minutes: 12, keywords: ["spectrum", "fourier", "푸리에", "고조파", "dB", "decibel", "FFT"] },
        ],
      },
    ],
  },
  {
    id: "analog",
    title: "2단계 · 반도체와 아날로그 회로",
    summary: "회로에 '제어' 능력을 부여한다: 스위칭, 증폭, 전압 안정화.",
    chapters: [
      {
        id: "semiconductors",
        title: "반도체 소자",
        summary: "다이오드, 트랜지스터, MOSFET이 어떻게 동작하고 스위치로 어떻게 쓰이는지 설명한다.",
        icon: Triangle,
        lessons: [
          { slug: "diodes", title: "다이오드", summary: "전류의 일방향 밸브: 전압-전류 특성, 순방향 전압 강하, 일반적인 사용법.", level: "기초", minutes: 10, keywords: ["diode", "PN 접합", "쇼트키", "schottky", "순방향 전압 강하", "1N4148"] },
          { slug: "leds-zeners", title: "LED와 제너 다이오드", summary: "LED의 전류 제한 저항을 계산하고, 제너 다이오드로 기준 전압을 얻는 방법을 익힌다.", level: "기초", minutes: 10, keywords: ["LED", "zener", "전류 제한 저항", "제너 다이오드", "TL431"] },
          { slug: "bjt", title: "바이폴라 트랜지스터(BJT)", summary: "작은 전류로 큰 전류를 제어한다: 차단, 증폭, 포화의 세 가지 상태.", level: "기초", minutes: 14, keywords: ["BJT", "NPN", "PNP", "transistor", "β", "hFE", "포화", "S8050"] },
          { slug: "mosfet", title: "MOSFET", summary: "전압으로 제어하는 스위치: 문턱 전압, 온 저항, 구동.", level: "기초", minutes: 12, keywords: ["MOSFET", "NMOS", "PMOS", "Rds(on)", "Vgs", "게이트", "로우사이드 스위치", "하이사이드 스위치"] },
        ],
      },
      {
        id: "analog",
        title: "아날로그 회로",
        summary: "연산 증폭기와 트랜지스터로 구성한 증폭기, 비교기, 발진기.",
        icon: Activity,
        lessons: [
          { slug: "opamp-basics", title: "연산 증폭기 기초", summary: "두 가지 황금 법칙으로 대부분의 연산 증폭기 회로를 이해한다.", level: "기초", minutes: 12, keywords: ["op-amp", "연산 증폭기", "가상 단락", "가상 개방", "비교기", "comparator", "LM358"] },
          { slug: "opamp-circuits", title: "연산 증폭기 응용 회로", summary: "반전, 비반전, 전압 팔로워, 가산: 이득은 두 저항으로 결정된다.", level: "심화", minutes: 14, keywords: ["inverting", "non-inverting", "follower", "이득", "차동 증폭", "클리핑", "레일-투-레일"] },
          { slug: "transistor-amplifier", title: "트랜지스터 증폭 회로", summary: "트랜지스터의 정적 동작점을 설정해 왜곡 없이 증폭되도록 한다.", level: "심화", minutes: 14, keywords: ["common emitter", "공통 이미터", "바이어스", "정적 동작점", "Q점", "왜곡"] },
          { slug: "oscillators-555", title: "발진기와 555 타이머", summary: "회로가 스스로 주기 신호를 만드는 방법: RC 발진, 555, 수정 발진기.", level: "심화", minutes: 12, keywords: ["555", "oscillator", "astable", "멀티바이브레이터", "수정 발진기", "crystal", "슈미트 트리거"] },
        ],
      },
      {
        id: "power",
        title: "전원",
        summary: "모든 회로는 먼저 전원 공급을 해결해야 한다: 정류, 전압 안정화, 배터리.",
        icon: BatteryCharging,
        lessons: [
          { slug: "rectifiers", title: "정류와 필터링", summary: "교류를 직류로 바꾼다: 반파, 전파, 브리지 방식과 평활 커패시터.", level: "기초", minutes: 12, keywords: ["rectifier", "bridge", "브리지 정류기", "리플", "ripple", "평활 커패시터"] },
          { slug: "linear-regulators", title: "선형 전압 레귤레이터", summary: "LDO가 전압을 안정화하는 방식, 발열 이유, 사용하지 말아야 할 때를 설명한다.", level: "기초", minutes: 10, keywords: ["LDO", "7805", "AMS1117", "드롭아웃 전압", "dropout", "방열"] },
          { slug: "switching-regulators", title: "스위칭 전원: 벅과 부스트", summary: "인덕터와 고속 스위칭으로 효율적으로 강압, 승압한다.", level: "심화", minutes: 14, keywords: ["buck", "boost", "DC-DC", "듀티 사이클", "인덕터 전류", "동기 정류", "효율"] },
          { slug: "batteries", title: "배터리와 충전", summary: "용량, 방전 곡선, 리튬 배터리의 충전 과정을 이해합니다.", level: "기초", minutes: 10, keywords: ["battery", "lithium", "리튬 배터리", "18650", "CC/CV", "내부 저항", "보호 보드", "TP4056"] },
        ],
      },
    ],
  },
  {
    id: "systems",
    title: "3단계 · 디지털·마이크로컨트롤러·센서",
    summary: "0과 1에서 세상을 감지하는 시스템까지.",
    chapters: [
      {
        id: "digital",
        title: "디지털 회로",
        summary: "논리 게이트, 플립플롭, 그리고 아날로그 세계와 디지털 세계의 인터페이스.",
        icon: Binary,
        lessons: [
          { slug: "logic-gates", title: "논리 레벨과 논리 게이트", summary: "고준위와 저준위가 1과 0을 어떻게 나타내는지, 일곱 가지 게이트가 각각 무엇을 하는지.", level: "입문", minutes: 10, keywords: ["logic gate", "AND", "OR", "NOT", "NAND", "XOR", "진리표", "TTL", "CMOS", "74HC"] },
          { slug: "combinational", title: "이진수와 조합 논리", summary: "게이트 회로로 덧셈, 디코딩, 선택을 구현합니다.", level: "기초", minutes: 12, keywords: ["binary", "adder", "가산기", "decoder", "디코더", "mux", "16진수", "7세그먼트 디스플레이"] },
          { slug: "sequential", title: "플립플롭과 순차 논리", summary: "회로에 기억이 생깁니다: 플립플롭, 카운터, 시프트 레지스터.", level: "기초", minutes: 12, keywords: ["flip-flop", "D 플립플롭", "counter", "shift register", "클록", "74HC595", "레지스터"] },
          { slug: "adc-dac", title: "ADC와 DAC", summary: "샘플링, 양자화, 분해능, 그리고 에일리어싱이 무엇인지.", level: "기초", minutes: 12, keywords: ["ADC", "DAC", "샘플링 레이트", "분해능", "양자화", "aliasing", "나이퀴스트", "기준 전압"] },
          { slug: "pwm", title: "PWM 펄스 폭 변조", summary: "켜기와 끄기만으로 중간 밝기와 속도를 얻습니다.", level: "입문", minutes: 8, keywords: ["PWM", "duty cycle", "듀티 사이클", "디밍", "서보 모터", "모터 속도 제어"] },
        ],
      },
      {
        id: "mcu",
        title: "마이크로컨트롤러와 통신 인터페이스",
        summary: "마이크로컨트롤러 핀을 어떻게 쓰고, 칩끼리 어떻게 통신하는지.",
        icon: Cpu,
        lessons: [
          { slug: "gpio", title: "마이크로컨트롤러와 GPIO", summary: "푸시풀, 오픈 드레인, 풀업·풀다운, 버튼과 LED 연결 방법.", level: "입문", minutes: 12, keywords: ["GPIO", "MCU", "풀업", "풀다운", "pull-up", "오픈 드레인", "open drain", "푸시풀", "채터링 제거", "Arduino", "STM32", "ESP32"] },
          { slug: "uart", title: "UART 직렬 통신", summary: "두 개의 선, 약속된 보드레이트: 한 프레임 데이터의 모양.", level: "기초", minutes: 10, keywords: ["UART", "serial", "보드레이트", "baud", "TX", "RX", "시작 비트", "RS-232", "USB-시리얼 변환"] },
          { slug: "i2c", title: "I²C 버스", summary: "두 선에 여러 칩을 연결: 주소, 응답, 풀업 저항.", level: "기초", minutes: 12, keywords: ["I2C", "IIC", "SDA", "SCL", "ACK", "슬레이브 주소", "풀업 저항"] },
          { slug: "spi", title: "SPI 버스", summary: "4선 고속 동기 통신: 클록 극성과 위상.", level: "기초", minutes: 10, keywords: ["SPI", "MOSI", "MISO", "SCK", "CS", "CPOL", "CPHA", "칩 선택"] },
          { slug: "buses-overview", title: "CAN·RS-485·USB 개요", summary: "더 멀리, 노이즈에 더 강하게 가는 버스, 그리고 인터페이스 선택 방법.", level: "심화", minutes: 10, keywords: ["CAN", "RS-485", "USB", "차동 신호", "종단 저항", "1-Wire", "I2S"] },
        ],
      },
      {
        id: "sensors",
        title: "센서",
        summary: "온도, 빛, 움직임, 힘을 전기 신호로 바꾸어 마이크로컨트롤러로 읽어 들입니다.",
        icon: Thermometer,
        lessons: [
          { slug: "sensor-basics", title: "센서와 신호 컨디셔닝", summary: "감도, 측정 범위, 정확도, 분해능, 그리고 신호가 ADC로 전달되는 방식.", level: "기초", minutes: 10, keywords: ["sensor", "감도", "정밀도", "분해능", "신호 조건화", "교정", "필터링"] },
          { slug: "temperature", title: "온도 센서", summary: "서미스터, 디지털 온도 센서 칩, 열전대는 각각 어떤 용도에 적합한가.", level: "기초", minutes: 10, keywords: ["NTC", "thermistor", "서미스터", "DS18B20", "열전대", "PT100", "B 상수"] },
          { slug: "light-distance", title: "광·거리 센서", summary: "광저항, 포토다이오드, 적외선 및 초음파 거리 측정.", level: "기초", minutes: 12, keywords: ["LDR", "photodiode", "광감응", "적외선", "초음파", "HC-SR04", "ToF", "비행 시간"] },
          { slug: "motion", title: "동작·위치 센서", summary: "가속도계, 자이로스코프, 홀 소자 및 엔코더.", level: "심화", minutes: 12, keywords: ["IMU", "accelerometer", "gyroscope", "MPU6050", "홀", "hall", "encoder", "엔코더", "자력계"] },
          { slug: "force-environment", title: "힘·압력·환경 센서", summary: "스트레인 게이지와 브리지로 무게를 재는 방법, 습도·기압·가스를 측정하는 방법.", level: "심화", minutes: 12, keywords: ["strain gauge", "스트레인 게이지", "휘트스톤 브리지", "HX711", "무게 측정", "습도", "기압", "BME280", "가스"] },
        ],
      },
    ],
  },
  {
    id: "practice",
    title: "4단계 · 무선 통신과 회로 설계",
    summary: "RF 입문, 그리고 배운 내용을 회로도 한 장과 보드 한 장으로 옮기기.",
    chapters: [
      {
        id: "rf",
        title: "RF와 무선 통신",
        summary: "신호가 도선을 떠난 뒤: 전자기파, 변조, 안테나와 정합.",
        icon: RadioTower,
        lessons: [
          { slug: "em-waves", title: "전자기파와 무선 주파수 스펙트럼", summary: "주파수, 파장, 그리고 각 주파수 대역을 누가 점유하고 있는지.", level: "기초", minutes: 10, keywords: ["RF", "wavelength", "파장", "주파수 대역", "2.4G", "Sub-GHz", "ISM"] },
          { slug: "modulation", title: "변조: 반송파에 정보 싣기", summary: "진폭 변조, 주파수 변조, 위상 변조, 그리고 디지털 변조와 성상도.", level: "심화", minutes: 14, keywords: ["modulation", "AM", "FM", "ASK", "FSK", "PSK", "QAM", "성상도", "대역폭"] },
          { slug: "antennas", title: "안테나", summary: "안테나가 전류를 전자기파로 바꾸는 방식: 길이, 방사 패턴, 이득.", level: "심화", minutes: 12, keywords: ["antenna", "dipole", "다이폴", "이득", "dBi", "방사 패턴", "편파", "PCB 안테나"] },
          { slug: "transmission-lines", title: "전송선과 임피던스 정합", summary: "왜 50 Ω인지, 정합이 안 되면 신호가 어떻게 반사되어 돌아오는지.", level: "심화", minutes: 14, keywords: ["transmission line", "50 옴", "반사", "정재파비", "VSWR", "반사 손실", "스미스 차트", "특성 임피던스", "마이크로스트립 선로"] },
          { slug: "link-budget", title: "링크 버짓과 무선 통신 기술", summary: "신호가 얼마나 멀리 갈 수 있는지 계산해 보기; Wi-Fi, 블루투스, LoRa, NFC 각각의 위치.", level: "심화", minutes: 12, keywords: ["link budget", "dBm", "수신 감도", "경로 손실", "Wi-Fi", "BLE", "블루투스", "LoRa", "NFC", "Zigbee"] },
        ],
      },
      {
        id: "schematics",
        title: "회로도 읽기",
        summary: "낯선 회로도를 익숙한 작은 조각으로 나눠 봅니다.",
        icon: ScanSearch,
        lessons: [
          { slug: "symbols", title: "회로도 기호", summary: "기호 종류를 두루 익히고, 국가표준(GB)과 미국표준(ANSI) 두 가지 작도법을 구분합니다.", level: "입문", minutes: 10, keywords: ["symbol", "기호", "부품 번호", "국가표준(GB)", "IEC", "ANSI"] },
          { slug: "reading-schematics", title: "회로도 읽는 법", summary: "네트 라벨, 전원 기호, 버스: 신호 흐름에 따라 회로도를 읽습니다.", level: "기초", minutes: 12, keywords: ["schematic", "net label", "네트 라벨", "전원 기호", "블록 다이어그램", "신호 흐름"] },
          { slug: "common-blocks", title: "자주 쓰는 기본 회로", summary: "디커플링, 리셋, 수정 발진기, 레벨 변환, 역접속 방지: 보면 바로 알아볼 수 있습니다.", level: "기초", minutes: 14, keywords: ["decoupling", "디커플링", "리셋 회로", "레벨 변환", "역접속 방지", "ESD", "표시등", "자동 다운로드 회로"] },
          { slug: "datasheets", title: "데이터시트 읽기", summary: "절대 최대 정격, 대표값, 특성 곡선: 어디서부터 읽을지 알아봅니다.", level: "기초", minutes: 10, keywords: ["datasheet", "데이터시트", "절대 최대 정격", "대표값", "사양서", "핀 배치도"] },
        ],
      },
      {
        id: "design",
        title: "회로와 PCB 설계",
        summary: "아이디어에서 제대로 동작하는 보드까지, 그리고 디버깅하는 방법.",
        icon: CircuitBoard,
        lessons: [
          { slug: "design-flow", title: "요구사항부터 회로까지: 설계 과정", summary: "요구사항, 블록 다이어그램, 부품 선정, 회로도, PCB, 시제품 제작, 디버깅까지 전 과정.", level: "기초", minutes: 10, keywords: ["design flow", "부품 선정", "BOM", "블록 다이어그램", "시제품 제작", "EDA", "KiCad", "LCEDA"] },
          { slug: "pcb-basics", title: "PCB 기초", summary: "레이어, 배선, 비아, 패키지; 선을 얼마나 넓게 그려야 할지.", level: "기초", minutes: 12, keywords: ["PCB", "배선", "비아", "via", "구리 두께", "선폭", "패키지", "실크스크린", "솔더 마스크", "4층 기판"] },
          { slug: "layout-emc", title: "배치·접지·EMC", summary: "전류는 결국 돌아와야 합니다: 리턴 경로, 디커플링 루프, 간섭.", level: "심화", minutes: 14, keywords: ["layout", "grounding", "접지", "리턴 경로", "EMC", "EMI", "그라운드 플레인", "크로스토크"] },
          { slug: "measurement", title: "측정 장비와 디버깅", summary: "멀티미터, 오실로스코프, 로직 분석기 사용법과 보드가 동작하지 않을 때 먼저 확인할 것.", level: "기초", minutes: 12, keywords: ["multimeter", "oscilloscope", "멀티미터", "오실로스코프", "로직 분석기", "트리거", "프로브", "디버깅"] },
        ],
      },
    ],
  },
]

export interface LessonRef {
  stage: Stage
  chapter: Chapter
  lesson: LessonMeta
  /** "basics/ohms-law": the lesson's id everywhere (URL, progress, content path). */
  key: string
  /** Position in the whole course, from 0. */
  index: number
}

export const CHAPTERS: Chapter[] = STAGES.flatMap((s) => s.chapters)

export const LESSONS: LessonRef[] = STAGES.flatMap((stage) =>
  stage.chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ stage, chapter, lesson, key: `${chapter.id}/${lesson.slug}`, index: 0 }))),
).map((ref, index) => ({ ...ref, index }))

const byKey = new Map(LESSONS.map((l) => [l.key, l]))

export function findLesson(chapterId: string | undefined, slug: string | undefined): LessonRef | undefined {
  return byKey.get(`${chapterId}/${slug}`)
}

export function findChapter(chapterId: string | undefined): { stage: Stage; chapter: Chapter } | undefined {
  for (const stage of STAGES) {
    const chapter = stage.chapters.find((c) => c.id === chapterId)
    if (chapter) return { stage, chapter }
  }
  return undefined
}

export const lessonPath = (key: string) => `/learn/${key}`
export const chapterPath = (chapterId: string) => `/learn/${chapterId}`
