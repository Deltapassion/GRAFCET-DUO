// macOS : signature « ad hoc » (sans certificat Apple), indispensable pour que l'application
// démarre sur les Mac Apple Silicon (M1, M2…). Sans effet sur Windows et Linux.
const { execSync } = require('child_process');
const path = require('path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  const appPath = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.app');
  execSync(`codesign --force --deep --sign - "${appPath}"`, { stdio: 'inherit' });
};
