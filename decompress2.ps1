# Decompress governance seed file
$gzipPath = "governance_seed.json.gz"
$jsonPath = "governance_seed.json"

# Read gzip file and decompress
$gzipBytes = [System.IO.File]::ReadAllBytes($gzipPath)
$ms = New-Object System.IO.MemoryStream($gzipBytes)
$stream = New-Object System.IO.Compression.GzipStream($ms, [System.IO.Compression.CompressionMode]::Decompress)
$outputStream = New-Object System.IO.MemoryStream()
$stream.CopyTo($outputStream)
$outputStream.Close()
$stream.Close()
$ms.Close()

# Write decompressed JSON
[System.IO.File]::WriteAllText($jsonPath, [System.Text.Encoding]::UTF8.GetString($outputStream.ToArray()))

Write-Host "Decompressed to governance_seed.json"