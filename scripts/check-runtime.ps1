param(
    [string]$FrontendUrl = "http://localhost:8080",
    [int]$TimeoutSeconds = 60
)

$ErrorActionPreference = "Stop"
$baseUrl = $FrontendUrl.TrimEnd("/")
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$lastError = "Runtime did not become ready."

while ((Get-Date) -lt $deadline) {
    try {
        $frontendHealth = Invoke-RestMethod -Uri "$baseUrl/healthz"
        $monitoring = Invoke-RestMethod -Uri "$baseUrl/api/monitoring/status"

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

        Write-Output "Frontend: healthy"
        Write-Output "API and database: healthy"
        Write-Output "Poller: $($monitoring.worker_status)"
        exit 0
    }
    catch {
        $lastError = $_.Exception.Message
        Start-Sleep -Seconds 2
    }
}

throw "ARGOS runtime check timed out: $lastError"
