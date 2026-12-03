$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')
$env:WALLET_QA_API_PORT = '43933'
$env:WALLET_QA_WEB_PORT = '48338'
$env:EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:43933'
$env:WALLET_PREVIEW_DB = Join-Path (Get-Location) '.data/cashflow.sqlite'
npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node --env-file-if-exists=.env tests/serve-demo.mjs
