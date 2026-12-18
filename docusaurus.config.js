const lightCodeTheme = require('prism-react-renderer/themes/github');
const darkCodeTheme = require('prism-react-renderer/themes/dracula');
const fs = require('node:fs/promises');
const path = require('node:path');

// React 18's streaming renderer can split Chinese text and accessible names
// with NUL bytes (facebook/react#31134). Only repair generated HTML.
function cleanRenderedHtml() {
  return {
    name: 'clean-rendered-html',
    async postBuild({ outDir }) {
      const files = await fs.readdir(outDir, { recursive: true });
      for (const file of files) {
        if (!file.endsWith('.html')) continue;
        const target = path.join(outDir, file);
        const html = await fs.readFile(target, 'utf8');
        if (html.includes('\0')) await fs.writeFile(target, html.replaceAll('\0', ''));
      }
    },
  };
}

module.exports = async function createConfig() {
  const { default: remarkMath } = await import('remark-math');
  const { default: rehypeKatex } = await import('rehype-katex');

  return {
    title: 'SXQ HOME',
    tagline: 'Wiki',
    url: 'https://sxq8848.github.io',
    baseUrl: '/',
    favicon: 'img/favicon-64.png',
    organizationName: 'SXQ8848',
    projectName: 'SXQ8848.github.io',
    onBrokenLinks: 'warn',
    onBrokenMarkdownLinks: 'warn',
    trailingSlash: false,
    plugins: [cleanRenderedHtml],
    presets: [
      [
        '@docusaurus/preset-classic',
        {
          docs: {
            sidebarPath: require.resolve('./sidebars.js'),
            exclude: ['superpowers/**'],
            remarkPlugins: [remarkMath],
            rehypePlugins: [rehypeKatex],
          },
          blog: false,
          theme: {
            customCss: [
              require.resolve('katex/dist/katex.min.css'),
              require.resolve('./src/css/custom.css'),
            ],
          },
        },
      ],
    ],
    themeConfig: {
      colorMode: {
        defaultMode: 'dark',
        disableSwitch: false,
        respectPrefersColorScheme: true,
      },
      navbar: {
        title: 'SXQ HOME',
        logo: {
          alt: 'SXQ',
          src: 'img/favicon-64.png',
        },
        items: [
          { to: '/rc-filter', label: 'RC滤波计算器', position: 'left', className: 'navbar-rc-filter' },
          { to: '/pcb-current', label: '线宽过孔计算器', position: 'left', className: 'navbar-pcb-current' },
          { href: 'https://github.com/SXQ8848/SXQ8848.github.io', label: 'GitHub', position: 'right' },
        ],
      },
      footer: {
        style: 'dark',
        copyright: `Copyright © ${new Date().getFullYear()} SXQ`,
      },
      prism: {
        theme: lightCodeTheme,
        darkTheme: darkCodeTheme,
      },
    },
  };
};
