# Streaming engine: our own screen source (opscreen.c: XDamage capture + x264), GStreamer (webrtcbin, vp8/opus, NVENC/VA
# when present) and python-xlib for input.
FROM oven/bun:1.3-debian AS build
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev pkg-config libgstreamer1.0-dev libgstreamer-plugins-base1.0-dev libx264-dev libx11-dev libxext-dev libxdamage-dev libxfixes-dev
COPY opscreen.c /
RUN gcc -O2 -Wall -Wextra -Wno-unused-parameter -Wno-misleading-indentation -Wno-missing-field-initializers -shared -fPIC -o /libgstopscreen.so /opscreen.c \
      $(pkg-config --cflags --libs gstreamer-1.0 gstreamer-base-1.0 gstreamer-video-1.0 x264 x11 xext xdamage xfixes)

FROM oven/bun:1.3-debian
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-gi python3-xlib gir1.2-gstreamer-1.0 gir1.2-gst-plugins-base-1.0 gir1.2-gst-plugins-bad-1.0 \
      gstreamer1.0-tools gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-plugins-ugly \
      gstreamer1.0-libav gstreamer1.0-nice gstreamer1.0-pulseaudio gstreamer1.0-x libnice10 libxdamage1 xclip x11-utils \
 && rm -rf /var/lib/apt/lists/* && mkdir -m 1777 -p /tmp/.X11-unix
COPY --from=build /libgstopscreen.so /opt/gst/
WORKDIR /srv
COPY agent.ts exit.ts stream.py ./
ENV HOME=/tmp XDG_CACHE_HOME=/tmp GST_REGISTRY=/tmp/gst-registry.bin GST_PLUGIN_PATH=/opt/gst
RUN gst-inspect-1.0 opscreen >/dev/null && rm -f /tmp/gst-registry.bin
USER 1000
EXPOSE 9500
HEALTHCHECK --interval=15s --timeout=5s CMD bun -e "fetch('http://127.0.0.1:9500/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["bun", "agent.ts"]
