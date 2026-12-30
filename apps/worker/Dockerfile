# Browser worker: Xvfb + openbox + PulseAudio + a browser (all traffic through Tor), one set per room.
# Three browsers are in here, each room runs the one it asked for: Firefox ESR (the lightest), Chromium and Tor Browser.
FROM debian:13-slim AS torbrowser
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates gnupg xz-utils && rm -rf /var/lib/apt/lists/*
COPY tor/fetch.sh /fetch.sh
RUN sh /fetch.sh /tb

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
COPY chromium/setup.ts chromium/policies.json chromium/profile.sh /tmp/chromium/
RUN v=$(curl -fsSLo /dev/null -w '%{url_effective}' https://github.com/uBlockOrigin/uBOL-home/releases/latest | sed 's|.*/||') \
 && curl -fsSL -o /tmp/ubol.zip "https://github.com/uBlockOrigin/uBOL-home/releases/download/$v/uBOLite_$v.chromium.zip" \
 && unzip -q /tmp/ubol.zip -d /opt/ow/chromium/ubol && test -f /opt/ow/chromium/ubol/manifest.json \
 && mkdir -p /etc/chromium/policies/managed && bun /tmp/chromium/setup.ts /tmp/chromium/policies.json /opt/ow/chromium /etc/chromium/policies/managed/ow.json \
 && chmod -R a+rX /etc/chromium && sh /tmp/chromium/profile.sh /opt/ow/chromium/profile \
 && rm -rf /tmp/*.zip /tmp/chromium /tmp/.X11-unix /tmp/.X9-lock /opt/ow/chromium/newtab /opt/ow/chromium/ubol && chmod -R a+rX /opt/ow/chromium
# Tor Browser, as the Tor Project ships it; only its Tor is ours.
COPY --from=torbrowser /tb /opt/ow/tor-browser
COPY tor/policies.json /opt/ow/tor-browser/Browser/distribution/policies.json
COPY tor/user.js /opt/ow/tor-user.js
COPY autoconfig.js /opt/ow/tor-browser/Browser/defaults/pref/autoconfig.js
COPY mozilla.cfg /opt/ow/tor-browser/Browser/mozilla.cfg
# Where downloads would go: nobody but root can write there, so they always fail.
RUN mkdir -m 755 /opt/ow/no-downloads && mkdir -m 1777 -p /tmp/.X11-unix && useradd -u 1000 -m -d /home/ow ow 2>/dev/null || true
WORKDIR /srv
COPY agent.ts relay.ts ./
USER 1000
ENV HOME=/home/ow
EXPOSE 9400
HEALTHCHECK --interval=15s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:9400/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
