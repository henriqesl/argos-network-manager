param(
    [string]$OutputDirectory = "backups",
    [string]$ProjectName = "argos"
)

$ErrorActionPreference = "Stop"
$repositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$composeFile = Join-Path $repositoryRoot "compose.yaml"
$destinationDirectory = Join-Path $repositoryRoot $OutputDirectory
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$fileName = "argos-$timestamp.db"
$containerPath = "/tmp/$fileName"
$destinationPath = Join-Path $destinationDirectory $fileName
$composeArguments = @(
    "compose",
    "-p", $ProjectName,
    "--project-directory", $repositoryRoot,
    "-f", $composeFile
)

$runningServices = & docker @composeArguments ps --status running --services
if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the ARGOS Compose stack."
}

if ($runningServices -notcontains "api") {
    throw "The ARGOS API container is not running."
}

New-Item -ItemType Directory -Force -Path $destinationDirectory | Out-Null

try {
    & docker @composeArguments exec -T api `
        python -m app.maintenance.database_backup $containerPath
    if ($LASTEXITCODE -ne 0) {
        throw "Database backup failed inside the API container."
    }

    & docker @composeArguments cp "api:$containerPath" $destinationPath
    if ($LASTEXITCODE -ne 0) {
        throw "Could not copy the database backup to the host."
    }
}
finally {
    & docker @composeArguments exec -T api `
        python -c `
        "from pathlib import Path; Path('$containerPath').unlink(missing_ok=True)" `
        2>$null
}

Write-Output "Backup created: $destinationPath"
