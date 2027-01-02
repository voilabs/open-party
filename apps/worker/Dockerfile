# Browser worker: Xvfb + openbox + PulseAudio + a browser (all traffic through Tor), one set per room.
# Five browsers are in here, each room runs the one its server is set to: Open Party's own (browser/), Firefox ESR, Chromium, Brave
# and Tor Browser.
FROM debian:13-slim AS torbrowser
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates gnupg xz-utils && rm -rf /var/lib/apt/lists/*
COPY tor/fetch.sh /fetch.sh
RUN sh /fetch.sh /tb

FROM debian:13-slim AS nodialogs
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev && rm -rf /var/lib/apt/lists/*
COPY browser/no-dialogs.c /n.c
RUN gcc -O2 -Wall -Werror -shared -fPIC -o /no-dialogs.so /n.c

FROM oven/bun:1.3-debian
RUN apt-get update && apt-get install -y --no-install-recommends \
      xvfb openbox pulseaudio pulseaudio-utils unzip zip curl ca-certificates jq procps \
      libdbus-glib-1-2 libgtk-3-0 libasound2 libx11-xcb1 libxt6 fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji \
 && rm -rf /var/lib/apt/lists/*
# Debian's Firefox ESR. It is not Tor Browser: what hides the server is the network (this container has no route
# except the Tor SOCKS port), not the browser. Policies live where Debian's build reads them.
RUN apt-get update && apt-get install -y --no-install-recommends firefox-esr && rm -rf /var/lib/apt/lists/* \
 && firefox-esr --version > /opt/ow-firefox-version 2>/dev/null || true
COPY policies.json /usr/lib/firefox-esr/distribution/policies.json
COPY autoconfig.js /usr/lib/firefox-esr/defaults/pref/autoconfig.js
COPY mozilla.cfg /usr/lib/firefox-esr/mozilla.cfg
# New tab page: our own unsigned extension (ESR allows unsigned add-ons with xpinstall.signatures.required=false),
# force-installed by policy like uBO Lite.
COPY newtab /tmp/newtab
RUN mkdir -p /opt/ow && cd /tmp/newtab && zip -qr /opt/ow/newtab.xpi . && chmod 644 /opt/ow/newtab.xpi && rm -rf /tmp/newtab
COPY user.js openbox.xml /opt/ow/
# uBlock Origin Lite (declarative rules, no filter lists held in memory), fetched at build time and force-installed by
# policy; every other extension is blocked.
RUN curl -fsSL -o /opt/ow/ubol.xpi https://addons.mozilla.org/firefox/downloads/latest/ublock-origin-lite/latest.xpi \
 && unzip -p /opt/ow/ubol.xpi manifest.json | grep -q 'uBOLiteRedux@raymondhill.net' && chmod 644 /opt/ow/ubol.xpi
# Chromium: the same new tab page and blocker, packed and installed by policy.
RUN apt-get update && apt-get install -y --no-install-recommends chromium && rm -rf /var/lib/apt/lists/* && chromium --version > /opt/ow/chromium-version
COPY newtab /opt/ow/chromium/newtab
COPY chromium/manifest.json chromium/fit.js chromium/one-window.js /opt/ow/chromium/newtab/
COPY chromium/setup.ts chromium/policies.json chromium/profile.sh chromium/brave.ts /tmp/chromium/
RUN v=$(curl -fsSLo /dev/null -w '%{url_effective}' https://github.com/uBlockOrigin/uBOL-home/releases/latest | sed 's|.*/||') \
 && curl -fsSL -o /tmp/ubol.zip "https://github.com/uBlockOrigin/uBOL-home/releases/download/$v/uBOLite_$v.chromium.zip" \
 && unzip -q /tmp/ubol.zip -d /opt/ow/chromium/ubol && test -f /opt/ow/chromium/ubol/manifest.json \
 && mkdir -p /etc/chromium/policies/managed && bun /tmp/chromium/setup.ts /tmp/chromium/policies.json /opt/ow/chromium /etc/chromium/policies/managed/ow.json \
 && chmod -R a+rX /etc/chromium && sh /tmp/chromium/profile.sh /opt/ow/chromium/profile \
 && rm -rf /tmp/*.zip /tmp/.X11-unix /tmp/.X9-lock /opt/ow/chromium/newtab /opt/ow/chromium/ubol && chmod -R a+rX /opt/ow/chromium
# Brave: Chromium underneath, a little heavier, and it blocks adverts without an extension. From Brave's own signed repository.
RUN curl -fsSLo /usr/share/keyrings/brave.gpg https://brave-browser-apt-release.s3.brave.com/brave-browser-archive-keyring.gpg \
 && echo "deb [signed-by=/usr/share/keyrings/brave.gpg arch=$(dpkg --print-architecture)] https://brave-browser-apt-release.s3.brave.com/ stable main" > /etc/apt/sources.list.d/brave.list \
 && apt-get update && apt-get install -y --no-install-recommends brave-browser && rm -rf /var/lib/apt/lists/* /etc/cron.daily/brave-browser \
 && mkdir -p /opt/ow/brave && brave-browser --version > /opt/ow/brave/version \
 && mkdir -p /etc/brave/policies/managed && bun /tmp/chromium/brave.ts /etc/chromium/policies/managed/ow.json /opt/ow/chromium/newtab-id /etc/brave/policies/managed/ow.json \
 && chmod -R a+rX /etc/brave && sh /tmp/chromium/profile.sh /opt/ow/brave/profile brave && rm -rf /tmp/chromium /tmp/.X11-unix /tmp/.X9-lock && chmod -R a+rX /opt/ow/brave
# Our own browser: Chromium's engine as Electron packs it (npm checks the package, its installer checks the program), and our page
# around it. The libraries it needs came with Chromium above.
RUN mkdir -p /opt/ow/party && cd /opt/ow/party && echo '{"private":true,"trustedDependencies":["electron"]}' > package.json \
 && bun add electron@latest @ghostery/adblocker-electron && (test -x node_modules/electron/dist/electron || bun node_modules/electron/install.js) \
 && cd node_modules/electron/dist && rm -f resources/default_app.asar && ln -s /opt/ow/party/app resources/app && find locales -type f ! -name en-US.pak -delete \
 && echo "Open Party (Chromium $(ELECTRON_RUN_AS_NODE=1 ./electron -p process.versions.chrome))" > /opt/ow/party/version && rm -rf /root/.bun/install/cache /root/.cache/electron
COPY browser /opt/ow/party/app
COPY --from=nodialogs /no-dialogs.so /opt/ow/party/no-dialogs.so
COPY newtab /tmp/party/newtab
COPY chromium/fit.js /tmp/party/fit.js
RUN cd /opt/ow/party/app && bun build.ts /tmp/party/newtab /tmp/party/fit.js && rm -rf /tmp/party build.ts no-dialogs.c && chmod -R a+rX /opt/ow/party
# Tor Browser, as the Tor Project ships it; only its Tor is ours.
COPY --from=torbrowser /tb /opt/ow/tor-browser
COPY tor/policies.json /opt/ow/tor-browser/Browser/distribution/policies.json
COPY tor/user.js /opt/ow/tor-user.js
COPY autoconfig.js /opt/ow/tor-browser/Browser/defaults/pref/autoconfig.js
COPY mozilla.cfg /opt/ow/tor-browser/Browser/mozilla.cfg
# Where downloads would go: nobody but root can write there, so they always fail.
RUN mkdir -m 755 /opt/ow/no-downloads && mkdir -m 1777 -p /tmp/.X11-unix && useradd -u 1000 -m -d /home/ow ow 2>/dev/null || true
WORKDIR /srv
COPY agent.ts relay.ts page.ts ./
USER 1000
ENV HOME=/home/ow
EXPOSE 9400
HEALTHCHECK --interval=15s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:9400/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
