#!/bin/bash
set -e
cd /home/server/website_prototipe_zahir
/usr/bin/node node_modules/vite/bin/vite.js build
echo "Build finished successfully"
