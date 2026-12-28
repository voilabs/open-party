# Browser worker: Xvfb + openbox + PulseAudio + Firefox ESR (all traffic through Tor), one set per room.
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
RUN mkdir -m 1777 -p /tmp/.X11-unix && useradd -u 1000 -m -d /home/ow ow 2>/dev/null || true
WORKDIR /srv
COPY agent.ts relay.ts ./
USER 1000
ENV HOME=/home/ow
EXPOSE 9400
HEALTHCHECK --interval=15s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:9400/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
