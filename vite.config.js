import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    {
      name: 'strip-cdn-importmap-for-vite',
      transformIndexHtml(html) {
        return html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/i, '');
      },
    },
  ],
});
