#!/bin/sh
# Starts coturn with its secrets in a small database in memory instead of on the command line: coturn reads that one at every
# log-in, so the service on this machine (install.sh, sync_turn) can add and drop secrets without cutting anyone off.
# ops/turn/secrets has what the admin panel last sent; until then it is TURN_SECRET from .env.
DB=/run/turn/db; rm -f "$DB"
LIST=$(cat /ops/turn/secrets 2>/dev/null); [ -n "$LIST" ] || LIST=$TURN_SECRET
[ -n "$LIST" ] || { echo 'TURN_SECRET is empty' >&2; exit 1; }
for s in $LIST; do turnadmin -s "$s" -r "$TURN_REALM" -b "$DB" >/dev/null 2>&1; done
exec docker-entrypoint.sh turnserver "$@" "--userdb=$DB"
