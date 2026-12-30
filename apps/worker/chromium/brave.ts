// Build time: Brave's policies. All of Chromium's, minus uBlock Origin Lite: Brave blocks adverts itself, in native code. What it
// has beyond a browser (wallet, rewards, VPN, assistant, news, calls, its own Tor windows, statistics) is off.
const [src, idFile, out] = process.argv.slice(2), p = await Bun.file(src).json(), newtab = (await Bun.file(idFile).text()).trim();
p.ExtensionInstallForcelist = p.ExtensionInstallForcelist.filter((x: string) => x.startsWith(newtab)); delete p['3rdparty'];
p.URLBlocklist.push('brave://*'); p.URLAllowlist.push('chrome://brave-shields.top-chrome', 'brave://brave-shields.top-chrome');  // the lion button: ads on or off for one site
Object.assign(p, { BraveRewardsDisabled: true, BraveWalletDisabled: true, BraveVPNDisabled: true, BraveAIChatEnabled: false, BraveNewsDisabled: true, BraveTalkDisabled: true, TorDisabled: true,
  BravePlaylistEnabled: false, BraveSpeedreaderEnabled: false, BraveWaybackMachineEnabled: false, BraveWebDiscoveryEnabled: false, BraveP3AEnabled: false, BraveStatsPingEnabled: false,
  // Scrambled fingerprints can look like a robot to a site, and rooms do not hide what browser they are (docs/SECURITY.md).
  DefaultBraveFingerprintingV2Setting: 1, BraveReduceLanguageEnabled: false });
await Bun.write(out, JSON.stringify(p));
