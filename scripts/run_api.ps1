Set-Location "d:\payroll\ashok_payroll_api"
Get-Content .env | Where-Object { $_ -match '^\s*[^#\s]+=' } | ForEach-Object {
    $parts = $_.Split('=', 2)
    [System.Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), 'Process')
}
& .\mvnw.cmd spring-boot:run
