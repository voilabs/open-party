# The way out through Cloudflare WARP (admin panel: Room internet). Cloudflare's own Linux program is NOT in this image: it is fetched from
# Cloudflare's package server, which signs it, once an administrator has accepted Cloudflare's terms in the panel (agent.ts).
FROM oven/bun:1.3-debian
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl gpg libtss2-esys-3.0.2-0t64 libtss2-tctildr0t64 libdbus-1-3 libnss3 libsystemd0 libcap2 libssl3t64 zlib1g libzstd1 \
 && curl -fsSL https://pkg.cloudflareclient.com/pubkey.gpg | gpg --dearmor -o /usr/share/keyrings/cloudflare-warp.gpg \
 && . /etc/os-release && echo "deb [signed-by=/usr/share/keyrings/cloudflare-warp.gpg] https://pkg.cloudflareclient.com/ $VERSION_CODENAME main" > /etc/apt/warp.list \
 && apt-get purge -y gpg && apt-get autoremove -y && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /data && chown 1000:1000 /data && ln -s /data/state /var/lib/cloudflare-warp && ln -s /tmp/run /run/cloudflare-warp
WORKDIR /srv
COPY agent.ts ./
ENV HOME=/tmp
USER 1000
HEALTHCHECK --interval=30s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:1081/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
