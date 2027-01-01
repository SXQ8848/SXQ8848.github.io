import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './index.module.css';
import HomeCards from '../components/Home/HomeCards';

export default function Home() {
  const avatarUrl=useBaseUrl('/img/avatar.jpg');
  return (
    <Layout title="SXQ 的笔记">
      <main className={styles.home}>
        <div className={styles.page}>
          <header className={styles.header}>
            <img src={avatarUrl} alt="" className={styles.avatar} width="74" height="74"/>
            <div>
              <h1>SXQ 的笔记</h1>
              <nav aria-label="站内导航">
                <Link to="/docs/learning/intro">学习与积累</Link>
                <Link to="/docs/life/intro">生活与折腾</Link>
                <Link to="/about">关于我</Link>
              </nav>
            </div>
          </header>
          <HomeCards/>
        </div>
      </main>
    </Layout>
  );
}
