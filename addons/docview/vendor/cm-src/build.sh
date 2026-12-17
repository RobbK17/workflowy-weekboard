#!/bin/sh
# Rebuilds ../codemirror.js (CodeMirror 6, MIT licence, codemirror.net) for the note editor popup.
# Needs Node and npm. Run from this folder:  sh build.sh
set -e
npm init -y >/dev/null
npm i --no-save esbuild@0.24.0 @codemirror/state@6.4.1 @codemirror/view@6.34.1 @codemirror/commands@6.7.0 \
  @codemirror/language@6.10.3 @codemirror/lang-markdown@6.3.0 @codemirror/search@6.5.6 @lezer/highlight@1.2.1
npx esbuild entry.js --bundle --minify --format=iife --legal-comments=none \
  --alias:@codemirror/lang-html=./html-stub.js --outfile=../codemirror.js
rm -rf node_modules package.json package-lock.json
echo "Built ../codemirror.js. Change CM_BUILD in src/autocolumns.js so browsers fetch the new file."
