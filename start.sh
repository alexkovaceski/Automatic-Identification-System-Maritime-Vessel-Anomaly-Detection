#!/bin/bash
#
# start.sh - Easy static server for Sovereign AIS Anomaly Detection Demo
#
# Usage:
#   ./start.sh          # Start on port 3000
#   ./start.sh 8080     # Start on a different port
#   ./start.sh stop     # Stop the server
#
# Place this script in the same folder as index.html (the static site root).
#

PORT=${1:-3001}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PIDFILE="$SCRIPT_DIR/.ais-demo.pid"
LOGFILE="$SCRIPT_DIR/ais-demo.log"

start_server() {
    if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
        echo "✅ Already running (PID $(cat $PIDFILE))"
        echo "   Access: http://$(hostname -s):$PORT"
        return 0
    fi

    if [ ! -f "$SCRIPT_DIR/index.html" ]; then
        echo "❌ Error: index.html not found in $SCRIPT_DIR"
        echo "   Make sure you extracted the static site into this directory."
        exit 1
    fi

    echo "🚀 Starting Sovereign AIS Demo on port $PORT..."
    cd "$SCRIPT_DIR" || exit 1

    nohup python3 -m http.server "$PORT" --bind 0.0.0.0 > "$LOGFILE" 2>&1 &
    SERVER_PID=$!
    echo $SERVER_PID > "$PIDFILE"

    sleep 1

    if kill -0 $SERVER_PID 2>/dev/null; then
        echo "✅ Server started successfully!"
        echo "   PID: $SERVER_PID"
        echo "   Log: $LOGFILE"
        echo ""
        echo "🌐 Access from any Tailscale machine:"
        echo "   http://$(hostname -s):$PORT"
        echo "   (or http://alex-g15:$PORT)"
        echo ""
        echo "To stop: ./start.sh stop"
    else
        echo "❌ Failed to start server. Check $LOGFILE"
        rm -f "$PIDFILE"
        exit 1
    fi
}

stop_server() {
    if [ ! -f "$PIDFILE" ]; then
        echo "⚠️  No PID file found. Server may not be running."
        return 0
    fi

    PID=$(cat "$PIDFILE")
    if kill -0 "$PID" 2>/dev/null; then
        kill "$PID"
        echo "🛑 Stopped server (PID $PID)"
    else
        echo "⚠️  Process $PID was not running."
    fi
    rm -f "$PIDFILE"
}

case "$1" in
    stop)
        stop_server
        ;;
    *)
        if [[ "$1" =~ ^[0-9]+$ ]]; then
            PORT="$1"
        fi
        start_server
        ;;
esac
