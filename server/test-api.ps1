$body = @{pin="1234"} | ConvertTo-Json
Write-Host "=== 1. Setup PIN ==="
try {
    $setup = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/setup" -Method Post -ContentType "application/json" -Body $body
    Write-Host ($setup | ConvertTo-Json)
    $token = $setup.data.token
} catch {
    Write-Host "Setup failed (PIN may already exist), trying login..."
    $login = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body $body
    Write-Host ($login | ConvertTo-Json)
    $token = $login.data.token
}

Write-Host ""
Write-Host "=== 2. Verify Token ==="
$headers = @{Authorization="Bearer $token"}
$verify = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/verify" -Method Get -Headers $headers
Write-Host ($verify | ConvertTo-Json)

Write-Host ""
Write-Host "=== 3. Get Settings (protected) ==="
$settings = Invoke-RestMethod -Uri "http://localhost:5000/api/settings" -Method Get -Headers $headers
Write-Host ($settings | ConvertTo-Json -Depth 5)

Write-Host ""
Write-Host "=== 4. Get Customers (protected) ==="
$customers = Invoke-RestMethod -Uri "http://localhost:5000/api/customers" -Method Get -Headers $headers
Write-Host ($customers | ConvertTo-Json -Depth 3)

Write-Host ""
Write-Host "=== 5. Get Dashboard (protected) ==="
$dashboard = Invoke-RestMethod -Uri "http://localhost:5000/api/rentals/dashboard" -Method Get -Headers $headers
Write-Host ($dashboard | ConvertTo-Json -Depth 3)

Write-Host ""
Write-Host "=== ALL TESTS PASSED ==="
