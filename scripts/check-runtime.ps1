param(
    [Parameter(Mandatory = $true)]
    [string]$Username,
    [SecureString]$Password,
    [string]$FrontendUrl = "http://localhost:8080",
    [int]$TimeoutSeconds = 60
)

$ErrorActionPreference = "Stop"

if ($null -eq $Password) {
    $Password = Read-Host "Password" -AsSecureString
}

$credential = New-Object System.Management.Automation.PSCredential(
    $Username,
    $Password
)
$plaintextPassword = $credential.GetNetworkCredential().Password
$baseUrl = $FrontendUrl.TrimEnd("/")
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$lastError = "Runtime did not become ready."
$webSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$csrfToken = $null
$ready = $false

try {
    $loginBody = @{
        username = $Username
        password = $plaintextPassword
    } | ConvertTo-Json

    while ((Get-Date) -lt $deadline) {
        try {
            $frontendHealth = Invoke-RestMethod -Uri "$baseUrl/healthz"

            if ($null -eq $csrfToken) {
                Invoke-RestMethod `
                    -Method Post `
                    -Uri "$baseUrl/api/auth/login" `
                    -ContentType "application/json" `
                    -Body $loginBody `
                    -WebSession $webSession | Out-Null

                $csrfToken = ($webSession.Cookies.GetCookies(
                    [uri]$baseUrl
                ) | Where-Object Name -eq "argos_csrf").Value

                if (-not $csrfToken) {
                    throw "Authentication did not issue a CSRF cookie."
                }
            }

            $monitoring = Invoke-RestMethod `
                -Uri "$baseUrl/api/monitoring/status" `
                -WebSession $webSession

            if ($frontendHealth.Trim() -ne "ok") {
                throw "Frontend health check returned an unexpected response."
            }

            $expectedWorkerStatus = if ($monitoring.polling_enabled) {
                "running"
            }
            else {
                "disabled"
            }

            if ($monitoring.worker_status -ne $expectedWorkerStatus) {
                throw "Poller status is '$($monitoring.worker_status)'."
            }

            $ready = $true
            break
        }
        catch {
            $lastError = $_.Exception.Message
            Start-Sleep -Seconds 2
        }
    }

    if (-not $ready) {
        throw "ARGOS runtime check timed out: $lastError"
    }

    Write-Output "Frontend: healthy"
    Write-Output "API and database: healthy"
    Write-Output "Poller: $($monitoring.worker_status)"
}
finally {
    $plaintextPassword = $null

    if ($csrfToken) {
        try {
            Invoke-RestMethod `
                -Method Post `
                -Uri "$baseUrl/api/auth/logout" `
                -Headers @{ "X-CSRF-Token" = $csrfToken } `
                -WebSession $webSession | Out-Null
        }
        catch {
            Write-Warning "Runtime check could not close its session."
        }
    }
}
