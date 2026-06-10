#!/bin/bash
#
# Sober Copilot — Vendor Library Download Script
# Downloads KaTeX and ECharts for offline bundling.
#

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
LIB_DIR="$(dirname "$SCRIPT_DIR")/lib"

echo "=== Sober Copilot: Vendor Setup ==="
echo "Target: $LIB_DIR"
echo ""

# --- KaTeX ---
KATEX_VERSION="0.16.9"
echo "[1/3] Downloading KaTeX v${KATEX_VERSION}..."

# KaTeX JS
curl -sL "https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.js" \
  -o "${LIB_DIR}/katex.min.js"
echo "  ✓ katex.min.js ($(wc -c < "${LIB_DIR}/katex.min.js" | tr -d ' ') bytes)"

# KaTeX CSS
curl -sL "https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/katex.min.css" \
  -o "${LIB_DIR}/katex.min.css"
echo "  ✓ katex.min.css ($(wc -c < "${LIB_DIR}/katex.min.css" | tr -d ' ') bytes)"

# KaTeX fonts (subset: only what's needed for standard math)
FONTS_DIR="${LIB_DIR}/fonts"
mkdir -p "${FONTS_DIR}"
for font in KaTeX_Main-Regular.woff2 KaTeX_Main-Bold.woff2 \
            KaTeX_Main-Italic.woff2 KaTeX_Math-Italic.woff2 \
            KaTeX_Size1-Regular.woff2 KaTeX_Size2-Regular.woff2 \
            KaTeX_Size3-Regular.woff2 KaTeX_Size4-Regular.woff2 \
            KaTeX_AMS-Regular.woff2 KaTeX_Caligraphic-Regular.woff2; do
  curl -sL "https://cdn.jsdelivr.net/npm/katex@${KATEX_VERSION}/dist/fonts/${font}" \
    -o "${FONTS_DIR}/${font}"
done
echo "  ✓ KaTeX fonts (10 files)"

# --- ECharts ---
ECHARTS_VERSION="5.5.0"
echo "[2/3] Downloading ECharts v${ECHARTS_VERSION}..."

curl -sL "https://cdn.jsdelivr.net/npm/echarts@${ECHARTS_VERSION}/dist/echarts.min.js" \
  -o "${LIB_DIR}/echarts.min.js"
echo "  ✓ echarts.min.js ($(wc -c < "${LIB_DIR}/echarts.min.js" | tr -d ' ') bytes)"

# --- Icons ---
echo "[3/3] Generating extension icons..."
ICONS_DIR="$(dirname "$SCRIPT_DIR")/icons"
# A simple SVG icon converted to PNG is ideal; for now we create a note
cat > "${ICONS_DIR}/README.md" << 'ICONEOF'
# Icon Files

Replace these placeholder files with actual PNG icons:

- `icon16.png`  (16×16)
- `icon48.png`  (48×48)
- `icon128.png` (128×128)

Recommended design: A minimalist `[>_]` terminal prompt symbol on a dark
background (#0a0a0c) with green (#3fb950) accent.

Generate with any image editor or use the SVG template in `icon.svg`.
ICONEOF

echo "  ✓ Icon README created"

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Next steps:"
echo "  1. Add icon PNG files to icons/"
echo "  2. Go to chrome://extensions"
echo "  3. Enable 'Developer mode'"
echo "  4. Click 'Load unpacked' and select the browser-extension/ folder"
echo ""
