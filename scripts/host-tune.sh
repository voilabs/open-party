#!/bin/sh
# Host memory settings for small machines (run once as root on the Linux server, not inside a container).
# Safe to run again. Undo: `swapoff /dev/zram0; rmmod zram` and delete /etc/sysctl.d/90-openparty.conf.
set -eu
[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 1; }

# 1. zram: compressed swap in RAM. Idle browser memory (background tabs, old pages) is compressed about 3:1 instead
#    of the machine running out of memory and the kernel killing a room. Size: half of RAM.
if ! grep -q zram0 /proc/swaps 2>/dev/null; then
  modprobe zram
  mem_kb=$(awk '/MemTotal/ {print $2}' /proc/meminfo)
  echo zstd > /sys/block/zram0/comp_algorithm 2>/dev/null || echo lz4 > /sys/block/zram0/comp_algorithm
  echo $((mem_kb / 2))K > /sys/block/zram0/disksize
  mkswap /dev/zram0 >/dev/null && swapon -p 100 /dev/zram0
  echo "zram: $((mem_kb / 2 / 1024)) MB compressed swap on"
fi

# 2. Kernel memory behaviour: prefer zram over dropping file cache, keep a reserve so a spike does not freeze the host.
cat > /etc/sysctl.d/90-openparty.conf <<'EOF'
vm.swappiness = 150
vm.page-cluster = 0
vm.vfs_cache_pressure = 100
vm.min_free_kbytes = 65536
EOF
sysctl -q --system
echo "sysctl: settings applied (/etc/sysctl.d/90-openparty.conf)"

# 3. KSM (merging identical memory pages). Turned on here, but Firefox does not mark its memory as mergeable, so on its
#    own this saves little. It only helps for processes that opt in (kernel 6.4+, prctl PR_SET_MEMORY_MERGE).
if [ -w /sys/kernel/mm/ksm/run ]; then
  echo 1 > /sys/kernel/mm/ksm/run; echo 1000 > /sys/kernel/mm/ksm/pages_to_scan; echo 200 > /sys/kernel/mm/ksm/sleep_millisecs
  echo "ksm: on (helps only processes that opt in)"
fi

# Make zram come back after a reboot.
if command -v systemctl >/dev/null && [ ! -f /etc/systemd/system/openparty-zram.service ]; then
  cp "$0" /usr/local/sbin/openparty-host-tune.sh 2>/dev/null || true
  cat > /etc/systemd/system/openparty-zram.service <<'EOF'
[Unit]
Description=open party host memory settings (zram, sysctl)
After=local-fs.target
[Service]
Type=oneshot
ExecStart=/bin/sh /usr/local/sbin/openparty-host-tune.sh
RemainAfterExit=yes
[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload && systemctl enable openparty-zram.service >/dev/null && echo "systemd: runs again at boot"
fi
