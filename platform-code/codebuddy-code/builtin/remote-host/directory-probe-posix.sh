#!/bin/sh
# Fixed, read-only POSIX directory browser.
#
# stdin is one bounded JSON request. Paths are emitted as hex:<lowercase>
# so names keep spaces and non-ASCII bytes without a JSON runtime.
#
# Listing used to fork `od` once per name. A home directory of a few hundred
# folders took seconds. This script lists with one `find` and hex-encodes the
# whole batch in one `od`.

set -eu

MAX_REQUEST_BYTES=8192
MAX_PATH_BYTES=4096
MAX_CHILDREN=256

# The invoker writes one JSON line and a newline. read returns on that
# newline, so a short request does not wait to fill a block.
IFS= read -r request || true
if [ "${#request}" -gt "$MAX_REQUEST_BYTES" ] || [ -z "$request" ]; then
    exit 2
fi

json_string_field() {
    field=$1
    printf '%s' "$request" | sed -n "s/.*\"$field\"[[:space:]]*:[[:space:]]*\"\\([^\"\\\\]*\\)\".*/\\1/p" | head -n 1
}

decode_path_base64() {
    encoded=$1
    case "$encoded" in
        *[!A-Za-z0-9+/=]*|'') return 1 ;;
    esac
    printf '%s' "$encoded" | base64 -d 2>/dev/null
}

# One process for one string. Roots mode only calls this a handful of times.
hex_string() {
    encoded=$(printf '%s' "$1" | od -An -tx1 | tr -d ' \n')
    printf '"hex:%s"' "$encoded"
}

json_null() {
    printf 'null'
}

emit_roots() {
    printf '{"schemaVersion":1,"platform":"posix","home":'
    if [ -n "${HOME-}" ]; then hex_string "$HOME"; else json_null; fi
    printf ',"roots":[{"path":'
    hex_string '/'
    printf ',"label":'
    hex_string '/'
    printf '}],"current":null,"parent":null,"children":[],"truncated":false,"encoding":"utf8"}\n'
}

# Hex-encode every NUL-terminated path in $1 with a single od.
# stdout line 1 is the JSON array body; line 2 is 1 when the listing was cut.
emit_children_json() {
    list_file=$1
    LC_ALL=C od -An -tx1 -v "$list_file" | awk -v max_children="$MAX_CHILDREN" -v max_bytes="$MAX_PATH_BYTES" -v max_output=48000 '
        function basename_hex(value,    pos) {
            for (pos = length(value) - 1; pos > 0; pos -= 2) {
                if (substr(value, pos, 2) == "2f") {
                    return substr(value, pos + 2)
                }
            }
            return value
        }
        function emit_path(value,    pair_count, name, piece) {
            if (truncated || value == "") {
                return
            }
            pair_count = length(value) / 2
            if (pair_count > max_bytes) {
                return
            }
            if (count >= max_children) {
                truncated = 1
                return
            }
            name = basename_hex(value)
            piece = sprintf("{\"name\":\"hex:%s\",\"path\":\"hex:%s\",\"kind\":\"directory\"}", name, value)
            if (count > 0) {
                piece = "," piece
            }
            if (output_bytes + length(piece) > max_output) {
                truncated = 1
                return
            }
            printf "%s", piece
            output_bytes += length(piece)
            count++
        }
        BEGIN { count = 0; truncated = 0; buf = ""; output_bytes = 0 }
        {
            if (truncated) {
                next
            }
            for (i = 1; i <= NF; i++) {
                if ($i == "00") {
                    emit_path(buf)
                    buf = ""
                } else {
                    buf = buf $i
                }
            }
        }
        END {
            emit_path(buf)
            printf "\n%d\n", truncated ? 1 : 0
        }
    '
}

emit_children() {
    target=$1
    case "$target" in
        /) target='/' ;;
        //) target='/' ;;
        */) target=${target%/} ;;
    esac
    if [ -z "$target" ] || [ "${#target}" -gt "$MAX_PATH_BYTES" ]; then
        exit 3
    fi
    if [ ! -d "$target" ]; then
        exit 4
    fi

    list_file=$(mktemp "${TMPDIR:-/tmp}/cbc-dirs.XXXXXX") || exit 4
    # -print0 keeps spaces. find -L follows a symlink-to-directory the same
    # way `[ -d ]` did, and -maxdepth stops it from walking the tree.
    find -L "$target" -mindepth 1 -maxdepth 1 -type d -print0 > "$list_file" 2>/dev/null || true

    body_file=$(mktemp "${TMPDIR:-/tmp}/cbc-dirs-json.XXXXXX") || { rm -f "$list_file"; exit 4; }
    emit_children_json "$list_file" > "$body_file"
    children=$(sed -n '1p' "$body_file")
    truncated=$(sed -n '2p' "$body_file")
    rm -f "$list_file" "$body_file"
    if [ "$truncated" != 1 ]; then
        truncated=0
    fi

    parent=
    case "$target" in
        /) parent= ;;
        */*) parent=${target%/*}; [ -n "$parent" ] || parent='/' ;;
    esac

    printf '{"schemaVersion":1,"platform":"posix","home":'
    if [ -n "${HOME-}" ]; then hex_string "$HOME"; else json_null; fi
    printf ',"roots":[{"path":'
    hex_string '/'
    printf ',"label":'
    hex_string '/'
    printf '}],"current":'
    hex_string "$target"
    printf ',"parent":'
    if [ -n "$parent" ]; then hex_string "$parent"; else json_null; fi
    if [ "$truncated" = 1 ]; then
        trunc_json=true
    else
        trunc_json=false
    fi
    printf ',"children":[%s],"truncated":%s,"encoding":"utf8"}\n' "$children" "$trunc_json"
}

mode=$(json_string_field mode)
case "$mode" in
    roots) emit_roots ;;
    children)
        path_base64=$(json_string_field pathBase64)
        decoded_path=$(decode_path_base64 "$path_base64") || exit 3
        emit_children "$decoded_path"
        ;;
    *) exit 5 ;;
esac
