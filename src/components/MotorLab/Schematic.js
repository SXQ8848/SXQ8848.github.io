import React from 'react';
import { Zoom } from './MotorView';
import { parts, variants } from './parts';
import css from './motorAtlas.module.css';

// All connections between sheets use the same net label; filled points are junctions.
export function Wire({ d }) { return <path d={d} fill="none" stroke="var(--wire)" strokeWidth="2" strokeLinejoin="round"/>; }
export function Dot({x,y}) {return <circle cx={x} cy={y} r="4" fill="var(--wire)"/>;}
export function T({x,y,children,align='start',tone}) {
  return <text x={x} y={y} textAnchor={align} fill={tone||'var(--ink)'}>{children}</text>;
}
export function Earth({x,y}) {
  return <g transform={'translate('+x+' '+y+')'}><Wire d="M0 0v6m-13 0h26m-21 6h16m-11 6h6"/></g>;
}
function V({x,y,label,cap=false,flip=false}) {
  return <g transform={'translate('+x+' '+y+')'}>
    {cap ? <Wire d="M0 -24V-4M-13 -4H13M-13 4H13M0 4V24"/> :
      <><Wire d="M0 -24v8M0 16v8"/><rect x="-6" y="-16" width="12" height="32" fill="var(--paper)" stroke="var(--wire)" strokeWidth="2"/></>}
    <T x={flip?-17:17} y={6} align={flip?'end':'start'}>{label}</T>
  </g>;
}
function H({x,y,label,cap=false}) {
  return <g transform={'translate('+x+' '+y+')'}>
    <g transform="rotate(90)"><V x={0} y={0} cap={cap} label=""/></g>
    <T x={0} y={-15} align="middle">{label}</T>
  </g>;
}
function Chip({x=268,y=140,w=236,h,name,left,right}) {
  return <>
    <rect x={x} y={y} width={w} height={h} stroke="var(--wire)" fill="var(--panel)" strokeWidth="2.4" rx="7"/>
    <T x={x+w/2} y={y+29} align="middle" tone="var(--trace)">{name}</T>
    {[left,right].map((pins,i)=>pins.map(([py,pin])=>
      <T key={pin} x={i?x+w-10:x+10} y={py+6} align={i?'end':'start'}>{pin}</T>))}
  </>;
}
function Input({y,net,x=268,start=169}){
  return <><Wire d={'M'+start+' '+y+'H'+x}/><T x={start-7} y={y+6} align="end" tone="var(--trace)">{net}</T></>;
}
function Supply({v, dual=false, gate=false}) {
  return <>
    <T x="20" y="53" tone="var(--trace)">+{v} V</T>
    <Wire d="M83 47H122M170 47H729"/>
    <H x={146} y={47} label="F1"/>
    <T x="735" y="53" tone="var(--trace)">VM</T>
    {[182,dual?566:535,...(dual?[701]:[])].map((x,i)=>
      <g key={x}><Dot x={x} y={47}/><Wire d={'M'+x+' 47V59'}/><V cap x={x} y={83} flip={x===701} label={['C1  100 µF',dual?'C2':'C2  100 nF','C3'][i]}/><Earth x={x} y={107}/></g>)}
    <Wire d={'M337 47V140'+(dual||gate?'M438 47V140':'')}/>
    <Dot x={337} y={47}/><T x="326" y="133" align="end">{dual?'VMA':'VM'}</T>
    {(dual||gate) && <><Dot x={438} y={47}/><T x="448" y="133">{dual?'VMB':'VDRAIN'}</T></>}
  </>;
}

function Fault({y}) {
  return <><Input net="MCU · IRQ" y={y} start={142}/><Dot x={164} y={y} />
    <Wire d={'M164 '+y+'v-20M212 '+(y-20)+'h10'}/>
    <H x={188} y={y-20} label="R1  10k"/><T x={228} y={y-15} align="start" tone="var(--trace)">3V3</T></>;
}

function Brushed({cup}) {
  return <>
    <Supply v={cup?6:12}/>
    <Chip name="U1 · DRV8876" h={411}
      left={[[202,'IN1'],[246,'IN2'],[290,'PMODE'],[334,'nSLEEP'],[378,'IMODE'],[422,'VREF'],[510,'nFAULT']]}
      right={[[205,'OUT1'],[285,'OUT2'],[316,'CPH'],[386,'CPL'],[440,'VCP'],[503,'IPROPI']]}/>
    <Input y={202} net="MCU · PWM1"/><Input y={246} net="MCU · PWM2"/>
    <Input y={290} net="3V3"/><Input y={334} net="MCU · EN"/>
    <Input y={378} net="GND"/><Input y={422} net={cup?'DAC · 1.0 V':'DAC · 1.5 V'}/>
    <Fault y={510}/>
    <Wire d="M504 205H669V218M669 272V285H504"/>
    <circle cx="669" cy="245" r="27" fill="var(--tint)" stroke="var(--trace)" strokeWidth="2"/>
    <T x="669" y="251" align="middle">M</T><T x="707" y="251">M1</T>
    <Wire d="M504 316H590V327M590 375V386H504M504 440H573M621 440H696"/>
    <V cap x={590} y={351} label="C3  22 nF"/><H cap x={597} y={440} label="C4  100 nF"/>
    <T x="705" y="446" tone="var(--trace)">VM</T>
    <Wire d="M504 503H660M601 503V517"/>
    <T x="669" y="509" tone="var(--trace)">ADC · I</T>
    <Dot x={601} y={503}/><V x={601} y={541} label={cup?'R2  2k':'R2  1k'}/><Earth x={601} y={565}/>
    <T x="386" y="540" align="middle">GND · PGND · PAD</T>
    <Wire d="M386 551V565"/><Earth x={386} y={565}/>
    {cup && <>
      <T x={28} y={638} tone="var(--trace)">位置反馈与指端受力检测</T>
      <Chip name="E1 · 编码器" x={95} y={670} w={155} h={126} left={[[727,'VCC'],[772,'GND']]} right={[[727,'A'],[772,'B']]}/>
      <T x={16} y={733}>3V3</T><Wire d="M55 727H95M95 772H62V791M250 727H292M250 772H292"/>
      <Earth x={62} y={791}/><T x={301} y={733}>TIM A</T><T x={301} y={778}>TIM B</T>
      <T x={515} y={661} align="middle">3V3</T>
      <Wire d="M515 670V680M515 728V748M515 738H675"/>
      <V x={515} y={704} label="FSR1"/><Dot x={515} y={738}/>
      <V x={515} y={772} label="R3  10k"/><Earth x={515} y={796}/>
      <T x={683} y={744} tone="var(--trace)">ADC · F</T>
    </>}
  </>;
}

function Bipolar() {
  const ins=[[203,'STEP','MCU · STEP'],[243,'DIR','MCU · DIR'],[283,'MODE2','3V3'],[323,'MODE1/0','GND'],
    [363,'nSLEEP','MCU · WAKE'],[403,'nRESET','MCU · RESET'],[443,'nENBL','MCU · DIS'],[483,'DECAY','NC'],
    [523,'AVREF','REF · 1.2 V'],[563,'BVREF','REF · 1.2 V']];
  return <>
    <Supply v={24} dual/>
    <Chip name="U1 · DRV8825" h={562} left={[...ins,[638,'nFAULT']]}
      right={[[204,'AOUT1'],[265,'AOUT2'],[311,'BOUT1'],[372,'BOUT2'],[409,'CP1'],[473,'CP2'],[523,'VCP'],[631,'V3P3OUT']]}/>
    {ins.map(([y,pin,net])=>pin==='DECAY'?<g key={pin}><Wire d="M268 483h-35m-6 -6l12 12m0 -12l-12 12"/><T x="182" y="489">悬空</T></g>:<Input key={pin} y={y} net={net}/>)}
    <Fault y={638}/>
    {[204,311].map((y,i)=><g key={y} transform={'translate(504 '+y+')'}>
      <Wire d="M0 0H149V5a8.5 8.5 0 0 1 0 17a8.5 8.5 0 0 1 0 17a8.5 8.5 0 0 1 0 17v5H0"/>
      <T x={169} y={36}>M1 · {i?'B':'A'}</T>
    </g>)}
    <Wire d="M504 409H577V417M577 465V473H504"/>
    <V cap x={577} y={441} label="C4  10 nF"/>
    <Wire d="M504 523H585M633 523H710M542 523V580H585M633 580H683V523"/>
    <Dot x={542} y={523}/><Dot x={683} y={523}/>
    <H cap x={609} y={523} label="C5  100 nF"/><H x={609} y={580} label="R2  1M"/>
    <T x={718} y={529}>VM</T>
    <Wire d="M504 631H566V644"/><V cap x={566} y={668} label="C6  470 nF"/><Earth x={566} y={692}/>
    <T x={295} y={687}>ISENA</T><T x={465} y={687} align="end">ISENB</T>
    <T x={386} y={662} align="middle">GND + PAD</T>
    <Wire d="M311 702V733M453 702V733M386 702V714"/>
    <Earth x={386} y={714}/>
    <V flip x={311} y={757} label="R3  0.20 Ω"/><V x={453} y={757} label="R4  0.20 Ω"/>
    <Earth x={311} y={781}/><Earth x={453} y={781}/>
  </>;
}

function Mos({x,y,id,gate}) {
  return <g transform={'translate('+x+' '+y+')'}>
    <Wire d="M0 -34V-16H-18M-18 16H0V34M-19 -21v10m0 6v10m0 6v10M-26 -21v42M-26 0H-51M-99 0h-10M-18 0H0V16"/>
    <path d="M-17 0l9 -4v8Z" fill="var(--wire)"/>
    <H x={-75} y={0} label={gate}/>
    <T x={10} y={-9}>{id}</T>
  </g>;
}

function Inverter() {
  const input=[[202,'INHx / INLx','MCU · 6 PWM'],[242,'ENABLE','MCU · EN'],[282,'nSCS','MCU · CS'],[322,'SCLK / SDI','SCK / MOSI']];
  return <>
    <Supply v={24} gate/>
    <Chip name="U1 · DRV8323S" h={350} left={[...input,[385,'SDO'],[439,'nFAULT']]}
      right={[[204,'CPH'],[268,'CPL'],[316,'VCP'],[370,'DVDD'],[432,'VREF']]}/>
    {input.map(([y,,net])=><Input key={y} y={y} net={net}/>)}
    <Fault y={439}/>
    <Input y={385} net="MISO" start={106}/><Dot x={123} y={385}/>
    <Wire d="M123 385V367H158M206 367H218"/><H x={182} y={367} label="R2  10k"/><T x={224} y={372}>3V3</T>
    <Wire d="M504 204H576V212M576 260V268H504M504 316H566M614 316H691"/>
    <V cap x={576} y={236} label="C3  47 nF"/><H cap x={590} y={316} label="C4  1 µF"/>
    <T x={698} y={322}>VM</T>
    <Wire d="M504 370H565M613 370H669M504 432H571V448M571 432H673"/>
    <H cap x={589} y={370} label="C5  1 µF"/><Earth x={669} y={370}/>
    <T x={680} y={438}>3V3</T><Dot x={571} y={432}/><V cap x={571} y={472} label="C6  100 nF"/><Earth x={571} y={496}/>
    <T x={387} y={479} align="middle">AGND · PGND · PAD</T><Wire d="M386 490v10"/><Earth x={386} y={500}/>
    <T x={22} y={555} tone="var(--trace)">VM</T><Wire d="M63 549H668"/>
    {['A','B','C'].map((p,i)=>
      <g transform={'translate('+(166+251*i)+' 0)'} key={p}>
        <Dot x={0} y={549}/><Wire d="M0 549V572M0 640V692M0 760V786M0 834V853"/>
        <Mos x={0} y={606} id={'Q'+(i*2+1)} gate={'RG'+(i*2+1)}/>
        <Mos x={0} y={726} id={'Q'+(i*2+2)} gate={'RG'+(i*2+2)}/>
        <T x={-115} y={612} align="end">GH{p}</T><T x={-115} y={732} align="end">GL{p}</T>
        <Wire d="M-48 666H39M-45 775H0M-45 843H0"/>
        <Dot x={0} y={666}/><Dot x={0} y={775}/><Dot x={0} y={843}/>
        <T x={-55} y={672} align="end">SH{p}</T><T x={46} y={672} tone="var(--trace)">M1·{'UVW'[i]}</T>
        <V x={0} y={810} label={'RS'+(i+1)}/>
        <T x={-52} y={781} align="end">SP{p}</T><T x={-52} y={849} align="end">SN{p}</T><Earth x={0} y={853}/>
      </g>)}
    <T x={390} y={908} align="middle" tone="var(--trace)">U1 的 SOA / SOB / SOC → MCU 三路同步 ADC</T>
    <rect x="50" y="935" width="680" height="174" rx="10" stroke="var(--wire)" fill="none" strokeDasharray="7 5"/>
    {['U','V','W'].map((phase,i)=>
      <g transform={'translate('+(166+251*i)+' 0)'} key={phase}>
        <T x="0" y="965" align="middle" tone="var(--trace)">M1·{phase}</T>
        <Wire d="M0 974V987a8.5 8.5 0 0 1 0 17a8.5 8.5 0 0 1 0 17a8.5 8.5 0 0 1 0 17V1053"/>
      </g>)}
    <Wire d="M166 1053H668"/><Dot x={417} y={1053}/>
    <T x={390} y={1089} align="middle">M1 · 三相绕组星形连接，公共中性点悬浮</T>
  </>;
}

function Feedback({kind}) {
  if (kind==='bldc') return <>
    {['U','V','W'].map((p,i)=>
      <g key={p} transform={'translate('+(i*255+12)+' 0)'}>
        <T x="66" y="30" align="middle">M1·{p}</T>
        <Wire d="M66 40V57M66 105V138M66 121H173V138M66 186V195M173 186V195"/>
        <Dot x={66} y={121}/><Dot x={173} y={121}/>
        <V x={66} y={81} label={'R'+(3+i*2)+'  120k'}/>
        <V x={66} y={162} label={'R'+(4+i*2)}/>
        <V cap x={173} y={162} label={'CF'+(i+1)}/>
        <Earth x={66} y={195}/><Earth x={173} y={195}/>
        <T x={165} y={113} tone="var(--trace)">ADC {p}</T>
      </g>)}
    <T x="390" y="249" align="middle">R4、R6、R8 = 10 kΩ　·　CF1～CF3 按采样带宽选取</T>
  </>;
  if (kind==='pmsm') return <>
    {['A','B','C'].map((p,i)=>
      <g key={p} transform={'translate(0 '+(62+i*113)+')'}>
        <T x={16} y={6}>SO{p}</T>
        <Wire d="M64 0H117M165 0H313M225 0V12"/>
        <H x={141} y={0} label={'RF'+(i+1)+'  100 Ω'}/>
        <Dot x={225} y={0}/><V cap x={225} y={36} label={'CF'+(i+1)+'  1 nF'}/>
        <Earth x={225} y={60}/><T x={324} y={6} tone="var(--trace)">ADC {p}</T>
      </g>)}
    <Chip x={450} y={75} w={176} h={210} name="E1 · 角编码器" left={[]} right={[[141,'CS'],[185,'CLK'],[229,'DATA']]}/>
    <T x={538} y={29} align="middle">3V3</T><Wire d="M538 37V75M538 50H640M688 50H725M538 285V306"/>
    <Dot x={538} y={50}/><H cap x={664} y={50} label="CE  100 nF"/><Earth x={725} y={50}/><Earth x={538} y={306}/>
    {['CS2','SCK2','MISO2'].map((p,i)=><g key={p} transform={'translate(626 '+(141+44*i)+')'}>
      <Wire d="M0 0h47"/><T x={54} y={6}>{p}</T></g>)}
  </>;
  if (kind==='frameless') return <>
    <T x={94} y={29} align="middle">3V3</T>
    <Wire d="M94 38V63M94 111V175M94 140H234V175M94 223V240M234 223V240"/>
    <V x={94} y={87} label="R3  10k"/><V x={94} y={199} label="RT1"/>
    <V x={234} y={199} label="C7" cap/><Dot x={94} y={140}/><Dot x={234} y={140}/>
    <T x={158} y={130} tone="var(--trace)">ADC · T</T>
    <Earth x={94} y={240}/><Earth x={234} y={240}/>
    <T x={580} y={28} align="middle">+24 V</T>
    <Wire d="M580 36V54H692V88M580 54V70a11 11 0 0 1 0 22a11 11 0 0 1 0 22a11 11 0 0 1 0 22V193M692 88V159H580"/>
    <Dot x={580} y={54}/><Dot x={580} y={159}/>
    <path d="M680 120h24l-12 -22zM679 98h26" fill="var(--wire)" stroke="var(--wire)" strokeWidth="2"/>
    <T x={712} y={118}>D1</T><T x={565} y={103} align="end">BR1</T>
    <Mos x={580} y={227} gate="R4" id="Q7"/>
    <Wire d="M580 261V279M540 227V246M471 227H434"/>
    <T x={427} y={233} align="end">BRAKE_EN</T>
    <Dot x={540} y={227}/><V flip x={540} y={270} label="R5"/><Earth x={540} y={294}/><Earth x={580} y={279}/>
    <T x="24" y="314">E1 转子角 → SPI1　　E2 关节角 → SPI2</T>
  </>;
  if (kind==='hub') return <>
    {['U','V','W'].map((p,i)=><g key={p} transform={'translate('+(8+255*i)+' 0)'}>
      <T x={86} y={30} align="middle">3V3</T>
      <Wire d="M86 38V130M86 52H173V66M86 52H26V66M173 114V174H147M173 174H224M86 220V234"/>
      <Dot x={86} y={52}/><Dot x={173} y={174}/>
      <V x={173} y={90} label={'RH'+(i+1)}/><V cap x={26} y={90} label=""/>
      <Earth x={26} y={114}/><T x={44} y={105}>{'CH'+(i+1)}</T>
      <rect x="24" y="130" width="123" height="90" rx="6" stroke="var(--wire)" fill="var(--panel)" />
      <T x={86} y={160} align="middle">{'H'+(i+1)}</T><T x={86} y={190} align="middle">DRV5013</T>
      <Earth x={86} y={234}/><T x={189} y={163} tone="var(--trace)">H{p}</T>
    </g>)}
    <T x={390} y={286} align="middle">HU / HV / HW → MCU 捕获输入　·　每相独立上拉</T>
  </>;
  return <>
    <Chip x={313} y={56} w={187} h={310} name="U2 · AM26LV32E"
      left={[[124,'1A'],[176,'1B'],[228,'2A'],[280,'2B'],[332,'G / G̅']]} right={[[150,'1Y'],[254,'2Y']]}/>
    <T x={407} y={21} align="middle">3V3</T>
    <Wire d="M407 29V56M407 35H560M608 35H688M407 366V375"/>
    <H x={584} y={35} label="C7  100 nF" cap/><Dot x={407} y={35}/><Earth x={688} y={35}/><Earth x={407} y={375}/>
    {['A','B'].map((p,i)=><g key={p} transform={'translate(0 '+(124+i*104)+')'}>
      <T x={23} y={6}>尺 · {p}+</T><T x={23} y={58}>尺 · {p}−</T>
      <Wire d="M93 0H313M93 52H313M147 0v2M147 50v2M500 26H592"/><V x={147} y={26} label={'RT'+(i+1)+'  120 Ω'}/>
      <Dot x={147} y={0}/><Dot x={147} y={52}/><T x={602} y={32}>TIM · {p}</T>
    </g>)}
    <Input x={313} start={216} y={332} net="3V3 / GND"/>
    {[0,1].map(i=><g key={i} transform={'translate('+(63+390*i)+' 445)'}>
      <T x="0" y="6">3V3</T><Wire d="M39 0H83M131 0H238M174 0V24M174 51V58"/>
      <H x={107} y={0} label={'R'+(3+i)+'  10k'}/><Dot x={174} y={0}/>
      <Wire d="M174 24l-12 27h12"/><Dot x={174} y={24}/><Dot x={162} y={51}/><T x="244" y="6">{i?'LIM−':'LIM+'}</T>
      <Earth x={174} y={58}/><T x="196" y="44">{'SW'+(i+1)+' NC'}</T>
    </g>)}
  </>;
}

export default function Schematic({kind}) {
  const step = kind==='stepper';
  const dc = kind==='brushed'||kind==='coreless';
  const data = variants[kind];
  const content = (name,height,element) => <div className={css.sheet}>
    <div className={css.top}><b>{name}</b><span>同名网络相连</span></div>
    <Zoom title="电路图">
      <svg viewBox={'0 0 780 '+height} className={css.circuit} role="img" aria-label={name}>{element}</svg>
    </Zoom>
  </div>;
  const list = rows => <dl className={css.list}>{rows.map(([ref,text])=>
    <div key={ref}><dt>{ref}</dt><dd>{text}</dd></div>)}</dl>;
  return <div className={css.card} data-circuit={kind}>
    {content(data.name,step?820:dc?kind==='brushed'?610:840:1128,
      step ? <Bipolar/> : dc ? <Brushed cup={kind==='coreless'}/> : <Inverter/>)}
    <div className={css.hint}>{data.path}</div>
    {list(parts[step?'stepper':dc?'dc':'bridge'])}
    {!step&&!dc && content(data.sub,data.height,<Feedback kind={kind}/>)}
    {list(data.parts)}
    <div className={css.hint}>图中 k、M 表示 kΩ、MΩ。示例省略主控最小系统、接插件和部分保护网络。元件额定值与热设计需按实物复核。{' '}
      <a href={'https://www.ti.com/lit/ds/symlink/'+(step?'drv8825':dc?'drv8876':'drv8323')+'.pdf'}>驱动器手册</a>
      {data.source && <> · <a href={data.source}>接口器件资料</a></>}
    </div>
  </div>;
}
