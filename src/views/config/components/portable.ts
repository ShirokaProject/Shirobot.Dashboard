import { BlobReader, BlobWriter, TextReader, ZipReader, ZipWriter } from '@zip.js/zip.js'

export function dockerFiles() {
  // Keep the container command identical across shells. Relative mounts avoid Windows drive parsing.
  const seedArgs = 'run --rm --no-deps --user 0:0 --entrypoint /bin/sh -v ./data:/seed:ro,Z shirobot -ec'
  const seedCommand = [
    'ls -A /data >/dev/null',
    'if test $(ls -A /data | wc -l) -gt 0; then echo Data volume is not empty. >&2; exit 1; fi',
    'cp -R /seed/. /data/',
    'chown -R 1654:1654 /data'
  ].join('; ')

  return {
    'compose.yaml': `services:
  shirobot:
    image: ghcr.io/shirokaproject/shirobot:latest
    restart: unless-stopped
    environment:
      SHIROBOT_HOME: /data
    ports:
      - "127.0.0.1:7001:7001"
    volumes:
      - bot_data:/data
volumes:
  bot_data: {}
`,
    'import.sh': `#!/bin/sh
set -eu
cd "$(dirname "$0")"
test -d data && test -f compose.yaml || { echo "Missing data/ or compose.yaml" >&2; exit 1; }

docker_ready() { docker info >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; }
podman_ready() {
  podman info >/dev/null 2>&1 || return 1
  if podman compose version >/dev/null 2>&1; then provider=podman
  elif podman-compose version >/dev/null 2>&1; then provider=podman-compose
  else return 1; fi
}
provider=docker
case "\${1:-auto}" in
  auto) docker_ready || podman_ready || { echo "Start Docker or Podman with Compose installed." >&2; exit 1; } ;;
  docker) docker_ready || { echo "Docker Compose unavailable" >&2; exit 1; } ;;
  podman) podman_ready || { echo "Podman Compose unavailable" >&2; exit 1; } ;;
  *) echo "Usage: sh import.sh [docker|podman]" >&2; exit 1 ;;
esac
compose() {
  if [ "$provider" = podman-compose ]; then
    podman-compose -p shirobot_import -f compose.yaml "$@"
  else
    "$provider" compose -p shirobot_import -f compose.yaml "$@"
  fi
}
echo "Using $provider"
compose pull
compose ${seedArgs} '${seedCommand}'
compose up -d shirobot
`,
    'import.bat': `@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if not exist "data\\" goto missing
if not exist "compose.yaml" goto missing
if /i "%~1"=="podman" goto podman
if /i "%~1"=="docker" goto docker
if not "%~1"=="" goto usage
:docker
docker info >nul 2>&1 || goto fallback
docker compose version >nul 2>&1 || goto fallback
set "provider=docker compose"
goto deploy
:fallback
if /i "%~1"=="docker" goto unavailable
:podman
podman info >nul 2>&1 || goto unavailable
podman compose version >nul 2>&1 || goto standalone
set "provider=podman compose"
goto deploy
:standalone
podman-compose version >nul 2>&1 || goto unavailable
set "provider=podman-compose"
:deploy
echo Using %provider%
set "compose=%provider% -p shirobot_import -f compose.yaml"
%compose% pull || goto failed
%compose% ${seedArgs} "${seedCommand}" || goto failed
%compose% up -d shirobot || goto failed
popd
exit /b 0
:missing
echo Missing data/ or compose.yaml
goto failed
:usage
echo Usage: import.bat [docker^|podman]
goto failed
:unavailable
echo Start Docker or Podman with Compose installed.
:failed
popd
pause
exit /b 1
`.replace(/\n/g, '\r\n')
  }
}

export async function verifyHost(blob: Blob, digest: string) {
  if (!globalThis.crypto?.subtle) throw new Error('请使用 HTTPS 或 localhost 校验主程序。')
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const hex = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
  if (digest !== 'sha256:' + hex) throw new Error('主程序校验失败，请重新下载所选平台和版本的 ZIP。')
}

export async function pack(data: Blob, target: string, host?: Blob, nativeFiles = new Map<string, Blob>()) {
  const zip = new ZipWriter(new BlobWriter('application/zip'))
  const docker = target === 'docker'
  async function copy(blob: Blob, executable?: string) {
    const reader = new ZipReader(new BlobReader(blob))
    try {
      const files = (await reader.getEntries()).filter(e => !e.directory)
      if (executable && (files.length !== 1 || files[0]?.filename !== executable))
        throw new Error('主程序压缩包内容不符合预期。')
      for (const file of files) {
        const name = file.filename
        if (file.encrypted || file.unixMode && (file.unixMode & 0o170000) === 0o120000 ||
            /[\\:]/.test(name) || name.split('/').some(p => !p || p === '.' || p === '..'))
          throw new Error('压缩包包含无效路径或文件。')
        if (docker && !/^(config\.toml$|plugins\/|adapters\/)/.test(name)) continue
        const content = await file.getData(new BlobWriter(), { checkSignature: true })
        await zip.add((docker ? 'data/' : '') + name, new BlobReader(content), {
          unixMode: executable ? 0o100755 : 0o100600, level: executable ? 0 : 6
        })
      }
    } finally {
      await reader.close()
    }
  }
  if (docker) {
    for (const [name, text] of Object.entries(dockerFiles()))
      await zip.add(name, new TextReader(text), { unixMode: name.endsWith('.sh') ? 0o100755 : 0o100600 })
  } else {
    if (!host) throw new Error('请选择主程序 ZIP。')
    await copy(host, target.startsWith('win-') ? 'ShiroBot.exe' : 'ShiroBot')
  }
  await copy(data)
  for (const [name, file] of nativeFiles) {
    await zip.add((docker ? 'data/' : '') + name, new BlobReader(file), { unixMode: 0o100600 })
  }
  return zip.close()
}

export async function exampleData(paths: string[]) {
  const zip = new ZipWriter(new BlobWriter('application/zip'))
  for (const path of paths) await zip.add(path, new TextReader('# Demo only\n'))
  return zip.close()
}

// Portable caches are for direct launch. The migration endpoint only accepts data.
export async function migrationData(file: File) {
  const reader = new ZipReader(new BlobReader(file))
  try {
    const entries = await reader.getEntries()
    if (!entries.some(e => e.filename === 'ShiroBot' || e.filename === 'ShiroBot.exe') ||
        !entries.some(e => e.filename.startsWith('cache/native/'))) return file
  } finally { await reader.close() }
  const writer = new ZipWriter(new BlobWriter('application/zip'))
  await writer.appendZip(new BlobReader(file), {
    filter: e => !e.filename.startsWith('cache/native/') && !['ShiroBot', 'ShiroBot.exe'].includes(e.filename)
  })
  return new File([await writer.close()], file.name, { type: 'application/zip' })
}
