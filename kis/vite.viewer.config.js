export default { root: 'viewer', base: './', build: { outDir: '../dist-viewer', emptyOutDir: true, assetsDir: 'js', chunkSizeWarningLimit: 3000 }, server: { fs: { allow: ['..'] } } };
