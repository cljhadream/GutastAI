param(
    [Parameter(Mandatory=$true,Position=0)]
    [ValidateSet('search','metrics','draft','answer','append','inspect','publish','finish')]
    [string]$Action,
    [int]$Space,
    [string]$Goal,
    [string]$Page = 'p1',
    [string]$Url,
    [string[]]$Keywords,
    [ValidateSet('article','answer')][string]$Kind = 'article',
    [int]$PageNumber = 1,
    [string]$ContentFile,
    [string]$Digest,
    [switch]$Keep
)
$ErrorActionPreference = 'Stop'
if ($Action -ne 'search' -and $Action -ne 'metrics' -and $Action -ne 'draft' -and $Action -ne 'answer' -and $Action -ne 'inspect' -and !$Space) { throw '此操作需要当前任务的 Space 编号' }
if (!$Space -and !$Goal) { throw '新任务请提供 -Goal，后续调用沿用 -Space' }
$job = @{ action=$Action; space=$Space; goal=$Goal; page=$Page; url=$Url; keywords=$Keywords; kind=$Kind; pageNumber=$PageNumber; digest=$Digest; keep=$Keep.IsPresent }
if ($ContentFile) {
    $job.content = Get-Content -LiteralPath $ContentFile -Raw -Encoding UTF8 | ConvertFrom-Json
}
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($job | ConvertTo-Json -Depth 12 -Compress)))
$moduleUrl = ([Uri](Get-Item -LiteralPath (Join-Path $PSScriptRoot 'zhihu.mjs')).FullName).AbsoluteUri.Replace("'",'%27')
ego-browser nodejs -e "await (await import('$moduleUrl')).run('$encoded')"
exit $LASTEXITCODE
