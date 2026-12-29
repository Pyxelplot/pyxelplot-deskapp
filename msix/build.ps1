$ErrorActionPreference = "Stop"
$version = (Get-Content src-tauri/tauri.conf.json -Raw | ConvertFrom-Json).version
New-Item -ItemType Directory -Force msix/stage/Assets | Out-Null
Copy-Item src-tauri/target/release/pyxelplot.exe msix/stage/
Copy-Item src-tauri/icons/StoreLogo.png, src-tauri/icons/Square150x150Logo.png, src-tauri/icons/Square44x44Logo.png msix/stage/Assets/
(Get-Content msix/AppxManifest.xml -Raw).Replace("{VERSION}", "$version.0") | Set-Content msix/stage/AppxManifest.xml

$sdk = (Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object FullName | Select-Object -Last 1).DirectoryName
$msix = "Pyxelplot_${version}_x64.msix"
& "$sdk\makeappx.exe" pack /d msix/stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw "Packaging failed" }

$cert = New-SelfSignedCertificate -Type Custom -Subject "CN=CEA828F9-4D72-4373-AB84-813D9FD0A479" -KeyUsage DigitalSignature -CertStoreLocation Cert:\CurrentUser\My -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
Export-Certificate -Cert $cert -FilePath Pyxelplot.cer | Out-Null
& "$sdk\signtool.exe" sign /fd SHA256 /sha1 $cert.Thumbprint $msix
if ($LASTEXITCODE -ne 0) { throw "Signing failed" }
