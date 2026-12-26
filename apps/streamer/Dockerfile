# Streaming engine: GStreamer (webrtcbin, x264/vp8/opus, NVENC/VA when present) + python-xlib for input.
FROM oven/bun:1.3-debian
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-gi python3-xlib gir1.2-gstreamer-1.0 gir1.2-gst-plugins-base-1.0 gir1.2-gst-plugins-bad-1.0 \
      gstreamer1.0-tools gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-plugins-ugly \
      gstreamer1.0-libav gstreamer1.0-nice gstreamer1.0-pulseaudio gstreamer1.0-x libnice10 xclip x11-utils \
 && rm -rf /var/lib/apt/lists/* && mkdir -m 1777 -p /tmp/.X11-unix
WORKDIR /srv
COPY agent.ts stream.py ./
ENV HOME=/tmp XDG_CACHE_HOME=/tmp GST_REGISTRY=/tmp/gst-registry.bin
USER 1000
EXPOSE 9500
HEALTHCHECK --interval=15s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:9500/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
