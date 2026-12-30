// src/theme/Root.js
import React from 'react';
import Head from '@docusaurus/Head';
import { useLocation } from '@docusaurus/router';
import MusicPlayer from '../components/MusicPlayer';
import RainbowTrail from '../components/RainbowTrail';
import WhalePet from '../components/WhalePet';
import styles from './Root.module.css';

// ==================== 根组件 ====================
export default function Root({ children }) {
  const { pathname } = useLocation();
  const dock = ['/rc-filter', '/pcb-current', '/docs/learning/hardware/motors'].includes(pathname.replace(/\/$/, ''));
  return (
    <>
      {/* Prefetch the other theme's background so toggle is instant */}
      <Head>
        <link rel="prefetch" as="image" href="/img/to-the-moon.jpg" />
        <link rel="prefetch" as="image" href="/img/white_mode.webp" />
      </Head>

      {/* 背景层 — 跟随 data-theme 切换图片与透明度 */}
      <div className={styles.bgLayer} data-tools-docked={dock || undefined} />

      <RainbowTrail />
      <MusicPlayer dock={dock} />
      {children}
      <WhalePet dock={dock} />
    </>
  );
}
