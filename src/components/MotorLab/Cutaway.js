import React from 'react';
import { motors } from './motion';
import css from './motorAtlas.module.css';

const blue = '#427ed3', red = '#df5861', iron = '#8b9eb5', dark = '#415d77';
const labels = {
  brushed: [
    ['端盖与轴承',125,130], ['定子磁钢',220,87], ['电枢绕组',332,109], ['固定电刷',446,110],
    ['转轴',163,150], ['转子铁芯',279,169], ['换向片',432,170], ['供电端子',542,205],
  ],
  coreless: [
    ['轴承',125,130], ['导磁外壳',212,68], ['杯形绕组',328,96], ['电刷',462,109],
    ['输出轴',163,150], ['固定内磁体',263,177], ['杯底支架',403,185], ['换向片',468,169],
  ],
  bldc: [
    ['后轴承',123,130], ['定子叠片',230,85], ['三相绕组',352,99], ['前端盖',492,95],
    ['转轴',149,150], ['转子铁芯',248,163], ['转子磁钢',363,180], ['霍尔板选件',458,198],
  ],
  pmsm: [
    ['角度编码器',79,120], ['定子铁芯',238,84], ['分布绕组',357,100], ['前轴承',493,132],
    ['信号接口',74,182], ['转子铁芯',246,162], ['表贴磁钢',348,180], ['输出轴',534,147],
  ],
  stepper: [
    ['端盖',123,88], ['定子绕组',223,101], ['定子铁芯',379,84], ['轴承',494,132],
    ['转轴',155,150], ['前齿盘',239,163], ['轴向磁钢',307,163], ['后齿盘',383,163],
  ],
  frameless: [
    ['关节壳体',136,64], ['定子铁芯',235,85], ['相绕组',369,101], ['安装法兰',505,104],
    ['编码环',132,180], ['转子磁钢',234,168], ['中空转子套',364,160], ['走线通孔',478,144],
  ],
  hub: [
    ['轮胎',152,54], ['外转子轮壳',250,79], ['内贴磁钢',369,94], ['轮端轴承',484,123],
    ['固定轮轴',87,146], ['定子铁芯',248,164], ['定子绕组',362,178], ['出线口',541,152],
  ],
  linear: [
    ['读数头',171,87], ['动子背铁',257,80], ['三相线圈',378,116], ['直线光栅尺',512,69],
    ['磁轨背铁',116,188], ['永磁阵列',224,170], ['工作气隙',371,140], ['导轨基座',508,212],
  ],
};

function Tags({ items }) {
  return items.map(([name,x,y],i) => {
    const top = i < 4;
    const pos = 83 + i % 4 * 158;
    return <g key={name}>
      <path d={'M' + pos + ' ' + (top ? 32 : 253) + ' L' + x + ' ' + (top ? 47 : 237) + ' V' + y}
        stroke="var(--ink)" strokeWidth="1.4" strokeLinejoin="round" fill="none" />
      <circle cx={x} cy={y} r="3.5" fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.2" />
      <text x={pos} y={top ? 23 : 274} textAnchor="middle">{name}</text>
    </g>;
  });
}

function Symmetric({ children }) {
  return <>{children}<g transform="translate(0 284) scale(1 -1)">{children}</g></>;
}

function Bearing({ x }) {
  return <g transform={'translate('+x+' 0)'}>
    <rect x="-14" y="110" width="28" height="22" rx="3" fill="#546d87" />
    <circle cy="121" r="9" fill="#dce9f5" /><circle cy="121" r="4" fill="#95abc4" />
  </g>;
}

function Section({ kind, id }) {
  const copper = 'url(#cu-' + id + ')';
  const steel = 'url(#fe-' + id + ')';
  const shaft = 'url(#ax-' + id + ')';
  if (kind === 'linear') return <>
    <rect x="46" y="62" width="548" height="15" rx="4" fill={dark} />
    <path d="M46 69h548" stroke="#b9d6ef" strokeWidth="9" strokeDasharray="2 6" />
    <rect x="155" y="59" width="32" height="47" rx="4" fill="#14857e" />
    <rect x="187" y="73" width="266" height="20" rx="3" fill={steel} />
    {Array.from({length:6},(_,i)=><g key={i} transform={'translate('+(199+i*42)+' 90)'}>
      <rect width="33" height="42" rx="4" fill={copper} /><rect x="11" width="11" height="44" fill={iron} />
    </g>)}
    {Array.from({length:10},(_,i)=><g key={i} transform={'translate('+(60+i*52)+' 147)'}>
      <rect width="50" height="32" fill={i%2?blue:red} rx="3"/>
      <text x="25" y="22" className={css.white} textAnchor="middle">{i%2?'S':'N'}</text>
    </g>)}
    <rect x="49" y="179" width="542" height="20" fill={steel} />
    <path fill={dark} d="M39 199h562v22H39z" />
  </>;
  if (kind === 'frameless') return <Symmetric>
    <rect x="99" y="56" width="443" height="16" rx="4" fill={dark} />
    <rect x="162" y="72" width="288" height="22" fill={steel} />
    <rect x="151" y="94" width="310" height="12" fill={copper} rx="4" />
    <rect x="162" y="112" width="288" height="8" fill={red} />
    <rect x="121" y="120" width="399" height="8" fill={iron} />
    <rect x="492" y="86" width="28" height="42" rx="3" fill={steel} />
    <rect x="122" y="91" width="20" height="29" fill="#13887c" />
  </Symmetric>;
  if (kind === 'hub') return <>
    <Symmetric>
      <rect x="120" y="47" width="389" height="24" rx="10" fill="#314559"/>
      <path d="M139 53h354" stroke="#6c8196" strokeWidth="8" strokeDasharray="10 6" />
      <path d="M128 70H500V113H471V86H156V113H128z" fill={steel} />
      <rect x="183" y="86" width="263" height="13" rx="2" fill={red} />
      <rect x="176" y="107" width="277" height="13" rx="4" fill={copper} />
      <rect x="191" y="120" width="249" height="12" fill={iron} />
      <Bearing x={143}/><Bearing x={485}/>
    </Symmetric>
    <rect x="183" y="185" width="263" height="13" rx="2" fill={blue} />
    <rect x="62" y="132" width="507" height="20" fill={shaft}/>
    <path d="M454 144H555l25 49m-130 -46H551l22 49" stroke="#bd7027" strokeWidth="3" fill="none" />
  </>;
  const cup = kind === 'coreless';
  const dc = cup || kind === 'brushed';
  return <>
    <Symmetric>
      <path fill={steel} d="M107 112V68Q107 56 119 56H501Q510 56 510 70V112H482V76H137V112Z" />
      <Bearing x={123}/><Bearing x={494}/>
      {dc ? <>
        {cup ? <>
          <path d="M151 132V105H381V126H177V132Z" fill={red} />
          <rect x="168" y="88" width="231" height="12" rx="4" fill={copper} />
          <path d="M394 88h13v44h-13z" fill={dark} />
        </> : <>
          <rect x="170" y="76" width="214" height="21" rx="4" fill={blue} />
          <rect x="170" y="114" width="215" height="18" rx="1" fill={steel} />
          <rect x="156" y="104" width="243" height="12" rx="5" fill={copper} />
        </>}
        <rect x="421" y="114" width="56" height="18" fill={copper} rx="2"/>
        <rect x="437" y="87" width="27" height="27" rx="3" fill="#37465e" />
        <path d="M450 87H530V79H565" fill="none" stroke="#c97d36" strokeWidth="6" />
      </> : <>
        <rect x="166" y="76" width="277" height="16" fill={steel} />
        <rect x="153" y="92" width="300" height="14" rx="5" fill={copper} />
        {kind==='stepper' ? <>
          <rect x="187" y="113" width="106" height="19" fill={steel} />
          <rect x="325" y="113" width="106" height="19" fill={steel} />
          <rect x="293" y="112" width="16" height="20" fill={red} /><rect x="309" y="112" width="16" height="20" fill={blue} />
          <rect x="292" y="90" width="31" height="16" fill={iron}/>
        </> : <>
          <rect x="177" y="111" width="260" height="11" fill={red} />
          <rect x="177" y="122" width="260" height="10" fill={steel} />
        </>}
      </>}
    </Symmetric>
    <rect x={dc?48:70} y="132" width={dc?452:511} height="20" rx="3" fill={shaft}/>
    {kind==='brushed' && <rect x="170" y="187" width="214" height="21" rx="4" fill={red}/>}
    {cup && <rect x="179" y="159" width="202" height="20" rx="3" fill={blue}/>}
    {kind==='bldc' && <rect x="177" y="162" width="260" height="11" fill={blue}/>}
    {kind==='bldc' && <rect x="451" y="156" width="15" height="49" rx="2" fill="#168976"/>}
    {kind==='pmsm' && <g><rect x="59" y="96" width="41" height="91" rx="7" fill="#167975"/>
      <rect x="72" y="111" width="16" height="61" fill={steel} /></g>}
  </>;
}

export default function Cutaway({ kind }) {
  const id = 'motor-' + kind;
  return <svg className={css.section} viewBox="0 0 640 286" role="img" aria-label={motors[kind][0]+'内部结构图，'+labels[kind].map(l=>l[0]).join('、')}>
    <defs>
      <pattern id={'cu-'+id} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(23)">
        <rect width="7" height="7" fill="#d57a28"/><rect width="2.4" height="7" fill="#ffce7e"/>
      </pattern>
      <pattern id={'fe-'+id} patternUnits="userSpaceOnUse" width="6" height="6">
        <rect width="6" height="6" fill="#93a9bf"/><rect width="1" height="6" fill="#607a99"/>
      </pattern>
      <linearGradient id={'ax-'+id} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={dark}/><stop offset=".4" stopColor="#e2eaf0"/><stop offset="1" stopColor={dark}/>
      </linearGradient>
    </defs>
    <Section kind={kind} id={id}/>
    {kind!=='linear' && <path d="M24 142H615" stroke="var(--muted)" strokeDasharray="19 5 3 5" opacity=".65" />}
    <Tags items={labels[kind]}/>
  </svg>;
}
