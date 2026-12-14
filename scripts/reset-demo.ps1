# PassBox: đưa database demo về trạng thái bắt đầu kịch bản mua/bán.
# CHỈ dùng cho dev local. Script xóa toàn bộ dữ liệu (giữ schema/PostGIS) trong container
# passbox-postgres rồi nạp lại contracts/db/seed.sql + scripts/reset-demo.sql.
#
# Cách dùng (từ thư mục gốc repo):
#   powershell -ExecutionPolicy Bypass -File scripts/reset-demo.ps1
# hoặc trong PowerShell 7:
#   ./scripts/reset-demo.ps1
# Sau đó chạy backend + frontend như thường lệ.
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Container = if ($env:PASSBOX_DB_CONTAINER) { $env:PASSBOX_DB_CONTAINER } else { 'passbox-postgres' }
$DbName = if ($env:PASSBOX_DB_NAME) { $env:PASSBOX_DB_NAME } else { 'passbox' }
$DbUser = if ($env:PASSBOX_DB_USER) { $env:PASSBOX_DB_USER } else { 'passbox' }

function Fail([string]$Message) {
    Write-Error "LỖI: $Message"
    exit 1
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Fail 'không tìm thấy docker trong PATH'
}

& docker inspect $Container *> $null
if ($LASTEXITCODE -ne 0) {
    Fail "không thấy container '$Container'. Chạy: docker compose up -d postgres minio"
}

$Running = (& docker inspect --format '{{.State.Running}}' $Container).Trim()
if ($Running -ne 'true') {
    Fail "container '$Container' chưa chạy"
}

# Chỉ cho phép reset database dev đã biết. Không nhận host/DB từ biến môi trường tùy ý.
$EnvLines = & docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' $Container
$DbEnv = @($EnvLines | Where-Object { $_ -like 'POSTGRES_DB=*' }) -join ''
if ($DbEnv -ne "POSTGRES_DB=$DbName") {
    Fail "container '$Container' không phải database demo '$DbName' (thấy: '$DbEnv')"
}

foreach ($File in @('contracts/db/seed.sql', 'scripts/reset-demo-truncate.sql', 'scripts/reset-demo.sql')) {
    if (-not (Test-Path $File)) { Fail "thiếu tệp $File" }
}

Write-Host 'CẢNH BÁO: reset-demo sẽ XÓA toàn bộ dữ liệu trong database demo.'
Write-Host "Chỉ tiếp tục nếu '$Container/$DbName' là môi trường dev local."

& docker cp contracts/db/seed.sql "${Container}:/tmp/passbox-seed.sql" | Out-Null
& docker cp scripts/reset-demo-truncate.sql "${Container}:/tmp/passbox-truncate.sql" | Out-Null
& docker cp scripts/reset-demo.sql "${Container}:/tmp/passbox-reset-demo.sql" | Out-Null
if ($LASTEXITCODE -ne 0) { Fail 'không copy được tệp SQL vào container' }

function Invoke-Psql {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$PsqlArgs)
    & docker exec $Container psql -v ON_ERROR_STOP=1 -U $DbUser -d $DbName @PsqlArgs
    if ($LASTEXITCODE -ne 0) { throw "psql thất bại: $($PsqlArgs -join ' ')" }
}

try {
    Write-Host '1/3 Xóa dữ liệu cũ…'
    Invoke-Psql -q -f '/tmp/passbox-truncate.sql' | Out-Null

    Write-Host '2/3 Nạp seed…'
    Invoke-Psql -q -f '/tmp/passbox-seed.sql' | Out-Null

    Write-Host '3/3 Đặt lại dữ liệu demo…'
    Invoke-Psql -q -f '/tmp/passbox-reset-demo.sql' | Out-Null
}
finally {
    & docker exec $Container rm -f /tmp/passbox-seed.sql /tmp/passbox-truncate.sql /tmp/passbox-reset-demo.sql *> $null
}

$Summary = Invoke-Psql -tAc @"
SELECT 'người mua=' || available_balance ||
       ', tin OPEN=' || (SELECT COUNT(*) FROM listings WHERE status = 'OPEN') ||
       ', đơn=' || (SELECT COUNT(*) FROM orders) ||
       ', đề xuất=' || (SELECT COUNT(*) FROM offers) ||
       ', ngăn trống=' || (SELECT COUNT(*) FROM storage_slots WHERE status = 'FREE')
FROM wallets WHERE wallet_id = 'WLT-BUYER-01';
"@
Write-Host $Summary
Write-Host 'Xong. Đăng nhập demo: 0901000004 (mua), 0901000005 (bán), 0901000007 (Hub) — mật khẩu PassBox@2026.'
