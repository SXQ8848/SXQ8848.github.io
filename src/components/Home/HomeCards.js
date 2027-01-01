import React from 'react';
import Link from '@docusaurus/Link';
import styles from './HomeCards.module.css';

const notes = [
  ['motors', '电机的原理与应用', '换相、驱动电路与选型'],
  ['Communication_protocol', '通信协议与通信标准', 'SPI、I²C、CAN、I²S、PDM'],
  ['schematic-basics', '原理图设计入门', '提纲，待补充'],
];

export default function HomeCards() {
  return (
    <section className={styles.notes} aria-labelledby="hardware">
      <h2 id="hardware">硬件笔记</h2>
      <ul>
        {notes.map(([slug,title,topic])=>
          <li key={slug}>
            <Link to={'/docs/learning/hardware/'+slug}>
              <strong>{title}</strong><span>{topic}</span>
            </Link>
          </li>)}
      </ul>
    </section>
  );
}
