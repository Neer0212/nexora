param(
  [string]$PsqlPath,
  [string]$ConfigPath,
  [ValidateSet('catalog','historical')][string]$Scope = 'catalog',
  [switch]$Execute,
  [switch]$TargetIdentityVerified,
  [switch]$EffectiveReadOnlyPrivilegesReviewed,
  [switch]$FullTenantAggregateVisibilityReviewed
)
$ErrorActionPreference = 'Stop'
$planPath = Join-Path $PSScriptRoot 'inspection-plan.json'
$plan = Get-Content -LiteralPath $planPath -Raw | ConvertFrom-Json
$jobs = @($plan.$Scope)
if (-not $Execute) {
  $jobs | Select-Object id, purpose, prerequisites
  Write-Output 'PLAN ONLY: no credential prompt, connection, SQL or file write occurred.'
  return
}
# This branch is prepared for a future separately approved mission. It is not run in 2.6C-A.
if (-not $TargetIdentityVerified -or -not $EffectiveReadOnlyPrivilegesReviewed) {
  throw 'A separate target identity attestation and effective read-only access review are required.'
}
if ($Scope -eq 'historical' -and -not $FullTenantAggregateVisibilityReviewed) {
  throw 'Aggregate reporting views must have verified all-tenant visibility before this scope runs.'
}
if (-not [IO.Path]::IsPathFullyQualified($PsqlPath) -or -not (Test-Path -LiteralPath $PsqlPath -PathType Leaf)) {
  throw 'Supply the verified absolute path of an existing trusted psql client; do not install automatically.'
}
$config = Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
if ($config.projectRef -cne 'zhkvjxttphydtzpbraak' -or $config.apiOrigin -cne 'https://zhkvjxttphydtzpbraak.supabase.co') {
  throw 'Only the exact approved staging identity is permitted.'
}
if ($config.verifiedHost -cne 'db.zhkvjxttphydtzpbraak.supabase.co' -or
    $config.user -cne 'nexora_cert_ro' -or $config.database -cne 'postgres' -or $config.port -ne 5432) {
  throw 'Unreviewed endpoint or dedicated login. Obtain actual provider target evidence; do not guess hosts.'
}
if (-not [IO.Path]::IsPathFullyQualified($config.sslRootCert) -or -not (Test-Path -LiteralPath $config.sslRootCert -PathType Leaf)) {
  throw 'A verified local CA trust file is required for sslmode=verify-full.'
}
$outputRoot = [IO.Path]::GetFullPath($config.privateOutputDirectory)
if (Test-Path -LiteralPath $outputRoot) { throw 'Use a new private output directory; never overwrite evidence.' }
if (-not [IO.Path]::IsPathFullyQualified($config.privateOutputDirectory) -or
    $outputRoot.StartsWith((Get-Location).Path, [StringComparison]::OrdinalIgnoreCase) -or
    $outputRoot.StartsWith((Split-Path (Split-Path $PSScriptRoot -Parent) -Parent), [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Output must be an approved private directory outside the repository.'
}
# Audit artifacts can disclose hardcoded secrets in function source. No debug/transcript or raw console output.
# Direct hostname is only an allowlist, not identity proof. TargetIdentityVerified requires separate provider evidence.
# Pooler/IPv4-only access requires a reviewed variant; this runner does not invent pooler hosts or username suffixes.
$password = Read-Host 'Dedicated staging read-only database password (private input)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
$plainPassword = $null
try {
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  # No password or connection URL appears in arguments/source/logs. Only process-local libpq variables.
  $results = @()
  $allJobs = @($plan.catalog | Where-Object id -eq 'identity')
  $allJobs += @($jobs | Where-Object id -ne 'identity')
  foreach ($job in $allJobs) {
    # Historical scope uses only separately provisioned aggregate views; raw table templates are not executed.
    $query = if ($Scope -eq 'historical' -and $job.id -ne 'identity') { $job.aggregateViewQuery } else { $job.sql }
    if ($query -notmatch '^SELECT' -or $query.Contains(';')) { throw 'Unreviewed statement shape.' }
    $startInfo = [Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = $PsqlPath
    $startInfo.Arguments = '-X -w -q -A -t -v ON_ERROR_STOP=1 -f -'
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardInput = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    # Avoid inherited PGSERVICE/PGPASSFILE/options/credentials and production-related settings.
    $startInfo.Environment.Clear()
    foreach ($name in @('SystemRoot','WINDIR','TEMP','TMP','PATH')) {
      $value = [Environment]::GetEnvironmentVariable($name)
      if ($value) { $startInfo.Environment[$name] = $value }
    }
    $startInfo.Environment['PGHOST'] = $config.verifiedHost
    $startInfo.Environment['PGPORT'] = [string]$config.port
    $startInfo.Environment['PGDATABASE'] = $config.database
    $startInfo.Environment['PGUSER'] = $config.user
    $startInfo.Environment['PGPASSWORD'] = $plainPassword
    $startInfo.Environment['PGSSLMODE'] = 'verify-full'
    $startInfo.Environment['PGSSLROOTCERT'] = $config.sslRootCert
    $startInfo.Environment['PGCONNECT_TIMEOUT'] = '10'
    $startInfo.Environment['PGAPPNAME'] = 'nexora_cert_ro_catalog'
    $startInfo.Environment['PGOPTIONS'] = '-c default_transaction_read_only=on -c search_path=pg_catalog -c statement_timeout=30000 -c lock_timeout=2000 -c idle_in_transaction_session_timeout=15000'
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $startInfo
    [void]$process.Start()
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $started = [DateTime]::UtcNow
    $process.StandardInput.WriteLine("BEGIN READ ONLY;`n$query;`nROLLBACK;")
    $process.StandardInput.Close()
    if (-not $process.WaitForExit(45000)) { $process.Kill(); throw 'Read-only query timed out; raw output suppressed.' }
    $stdout = $stdoutTask.GetAwaiter().GetResult().Trim()
    $stderr = $stderrTask.GetAwaiter().GetResult()
    $startInfo.Environment.Remove('PGPASSWORD') | Out-Null
    if ($process.ExitCode -ne 0) { throw ('Read-only query failed: ' + $job.id + '; raw stderr/output suppressed. Stop and investigate grants/schema.') }
    # Catalog bodies/history may contain hardcoded secrets: stop rather than publish or echo them.
    if ($stdout -match '-----BEGIN .*PRIVATE KEY|sb_secret_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]+.[A-Za-z0-9_-]+.[A-Za-z0-9_-]+|postgres(?:ql)?://[^ ]+:[^ ]+@') {
      throw 'Potential credential in catalog output; do not save/print it. Request a controlled redaction review.'
    }
    $value = $stdout | ConvertFrom-Json
    if ($job.id -eq 'identity') {
      if ($value.current_user -cne 'nexora_cert_ro' -or $value.session_user -cne 'nexora_cert_ro' -or
          $value.read_only -cne 'on' -or $value.superuser -or $value.bypassrls -or $value.create_role -or
          $value.create_db -or $value.replication -or -not $value.login -or $value.inherit) {
        throw 'Dedicated database role identity/attributes do not match approved access.'
      }
    }
    $results += [pscustomobject]@{id=$job.id; observedAt=[DateTime]::UtcNow.ToString('o'); durationMs=([DateTime]::UtcNow-$started).TotalMilliseconds; data=$value}
    # Logs contain job label/status only; no raw data, host, password, JWT, stderr or connection URL.
    Write-Output ($job.id + ': read-only result received')
  }
  New-Item -ItemType Directory -Path $outputRoot | Out-Null
  $outputFile = Join-Path $outputRoot 'read-only-results.json'
  [IO.File]::WriteAllText($outputFile, (@{projectRef=$config.projectRef; scope=$Scope; queries=$results} | ConvertTo-Json -Depth 100))
  Get-FileHash -LiteralPath $outputFile -Algorithm SHA256 | Select-Object Algorithm,Hash
} finally {
  if ($passwordPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer) }
  $plainPassword = $null
  $password = $null
}
