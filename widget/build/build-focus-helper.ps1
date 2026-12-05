$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path $compiler)) { throw 'Windows .NET Framework C# compiler not found' }
$out = Join-Path $PSScriptRoot 'native'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$exe = Join-Path $out 'foreground-helper.exe'
$source = Join-Path $PSScriptRoot 'foreground-helper.cs'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ "/out:$exe" $source
if ($LASTEXITCODE -ne 0 -or !(Test-Path $exe)) { throw 'Foreground helper build failed' }
$p = Start-Process -FilePath $exe -ArgumentList '--self-test' -Wait -PassThru
if ($p.ExitCode -ne 0) { throw "Foreground helper smoke test failed: $($p.ExitCode)" }
