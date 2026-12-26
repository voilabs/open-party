FROM alpine:3.22
RUN apk add --no-cache tor curl
COPY torrc /etc/tor/torrc
RUN sed -i 's/\r$//' /etc/tor/torrc
USER tor
EXPOSE 9050
# Healthy only once a circuit is built and an exit really is a Tor exit.
HEALTHCHECK --interval=30s --timeout=20s --start-period=90s --retries=3 \
  CMD curl -s --socks5-hostname 127.0.0.1:9050 https://check.torproject.org/api/ip | grep -q '"IsTor":true' || exit 1
CMD ["tor", "-f", "/etc/tor/torrc"]
