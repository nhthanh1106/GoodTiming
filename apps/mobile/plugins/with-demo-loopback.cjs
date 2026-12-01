const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

module.exports = function withDemoLoopback(config) {
  config = withAndroidManifest(config, mod => {
    const application = mod.modResults.manifest.application[0];
    application.$['android:networkSecurityConfig'] = '@xml/mam_demo_network';
    return mod;
  });
  return withDangerousMod(config, ['android', async mod => {
    const output = join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    await mkdir(output, { recursive: true });
    await writeFile(join(output, 'mam_demo_network.xml'), [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<network-security-config>',
      '    <base-config cleartextTrafficPermitted="false" />',
      '    <domain-config cleartextTrafficPermitted="true">',
      '        <domain>127.0.0.1</domain>',
      '        <domain>localhost</domain>',
      '    </domain-config>',
      '</network-security-config>',
      '',
    ].join('\n'), 'utf8');
    return mod;
  }]);
};
