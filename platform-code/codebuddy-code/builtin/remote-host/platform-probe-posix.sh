#!/bin/sh
# Read-only POSIX platform probe.
#
# One SSH round trip already costs more than this script should. Facts come
# from a single `uname` and, on macOS, a single `sysctl`. JSON is built in
# the shell so a normal home path does not fork sed/tr per field. The
# versioned envelope stays: stdout may still carry a login banner.

set -eu

MARKER='CODEBUDDY_PLATFORM_PROBE_V1'
TERMINATOR='CODEBUDDY_PLATFORM_PROBE_END_V1'

# Quote a string or emit null. Control bytes (not UTF-8) become null so the
# decoder never has to accept them. Backslash and quote are escaped in-process.
json_string_or_null() {
    if [ -z "${1-}" ]; then
        printf 'null'
        return
    fi
    rest=$1
    out=
    while [ -n "$rest" ]; do
        char=${rest%"${rest#?}"}
        rest=${rest#?}
        case $char in
            [[:cntrl:]])
                printf 'null'
                return
                ;;
            \\) out="${out}\\\\" ;;
            \") out="${out}\\\"" ;;
            *) out="${out}${char}" ;;
        esac
    done
    printf '"%s"' "$out"
}

command_exists() {
    command -v "$1" >/dev/null 2>&1
}

uname_line=$(uname -sm 2>/dev/null || true)
uname_s=${uname_line%% *}
uname_m=${uname_line#* }
if [ "$uname_m" = "$uname_line" ]; then
    uname_m=
fi

os='unknown'
case "$uname_s" in
    Darwin) os='macos' ;;
    Linux) os='linux' ;;
esac

kernel_arch='other'
case "$uname_m" in
    x86_64|amd64) kernel_arch='x64' ;;
    arm64|aarch64) kernel_arch='arm64' ;;
    i386|i486|i586|i686) kernel_arch='x86' ;;
    armv7l|armv6l) kernel_arch='arm32' ;;
    '') kernel_arch='unknown' ;;
esac

native_arch=$kernel_arch
process_arch=$kernel_arch
rosetta='notApplicable'
if [ "$os" = 'macos' ] && command_exists sysctl; then
    # Two keys, one process. Empty proc_translated stays "notApplicable".
    sysctl_out=$(sysctl -n hw.machine sysctl.proc_translated 2>/dev/null || true)
    saved_ifs=$IFS
    IFS='
'
    # shellcheck disable=SC2086
    set -- $sysctl_out
    IFS=$saved_ifs
    sysctl_machine=${1-}
    sysctl_opt=${2-}
    case "$sysctl_machine" in
        arm64) native_arch='arm64' ;;
        x86_64) native_arch='x64' ;;
    esac
    case "$process_arch" in
        arm64|x64) ;;
        *) process_arch=$native_arch ;;
    esac
    if [ "$sysctl_opt" = '1' ]; then
        rosetta='translated'
        native_arch='arm64'
        process_arch='x64'
    elif [ -n "$sysctl_opt" ]; then
        rosetta='native'
    fi
elif [ "$os" = 'macos' ]; then
    rosetta='unknown'
fi

libc='unknown'
libc_version='null'
if [ "$os" = 'linux' ] && command_exists getconf; then
    gnu_libc=$(getconf GNU_LIBC_VERSION 2>/dev/null || true)
    case "$gnu_libc" in
        glibc\ *)
            libc='glibc'
            libc_version=$(json_string_or_null "${gnu_libc#glibc }")
            ;;
        musl)
            libc='musl'
            ;;
        '')
            if [ -r /etc/alpine-release ]; then
                libc='musl'
            fi
            ;;
    esac
elif [ "$os" = 'linux' ] && [ -r /etc/alpine-release ]; then
    libc='musl'
fi

wsl='none'
if [ "$os" = 'linux' ]; then
    kernel_release=$(uname -r 2>/dev/null || true)
    case "$kernel_release" in
        *[Mm]icrosoft*WSL2*|*WSL2*) wsl='wsl2' ;;
        *[Mm]icrosoft*WSL1*|*WSL1*) wsl='wsl1' ;;
        *[Mm]icrosoft*) wsl='unknown' ;;
    esac
    if [ "$wsl" = 'none' ] && [ -r /proc/version ]; then
        IFS= read -r proc_version < /proc/version || proc_version=
        case "$proc_version" in
            *[Mm]icrosoft*) wsl='unknown' ;;
        esac
    fi
fi

home_value=${HOME-}
user_id=
if command_exists id; then
    user_id=$(id -u 2>/dev/null || true)
fi

shell_kind='unknown'
case "${SHELL##*/}" in
    sh|bash|zsh|ksh) shell_kind=${SHELL##*/} ;;
esac

if command_exists curl; then tool_curl=true; else tool_curl=false; fi
if command_exists tar; then tool_tar=true; else tool_tar=false; fi
if command_exists unzip; then tool_unzip=true; else tool_unzip=false; fi
if command_exists sha256sum || command_exists shasum; then tool_sha256=true; else tool_sha256=false; fi

os_version=$(uname -r 2>/dev/null || true)
payload=$(printf '%s' "{\"schemaVersion\":1,\"probeKind\":\"posix\",\"os\":\"$os\",\"osVersion\":$(json_string_or_null "$os_version"),\"kernelArch\":\"$kernel_arch\",\"nativeArch\":\"$native_arch\",\"processArch\":\"$process_arch\",\"libc\":\"$libc\",\"libcVersion\":$libc_version,\"wsl\":\"$wsl\",\"rosetta\":\"$rosetta\",\"home\":$(json_string_or_null "$home_value"),\"userId\":$(json_string_or_null "$user_id"),\"shellKind\":\"$shell_kind\",\"tools\":{\"curl\":$tool_curl,\"tar\":$tool_tar,\"unzip\":$tool_unzip,\"sha256\":$tool_sha256},\"diskFreeBytes\":null,\"desktop\":{\"present\":null,\"kind\":null}}")

if command_exists base64; then
    encoded=$(printf '%s' "$payload" | base64 | tr -d '\n')
else
    encoded=
fi

if [ -z "$encoded" ]; then
    exit 1
fi

printf '%s\n' "$MARKER"
printf '%s\n' "$encoded"
printf '%s\n' "$TERMINATOR"
