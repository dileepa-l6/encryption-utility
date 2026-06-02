#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# generate-pii-keys.sh
#
# Generates a cryptographically secure AES-256 key (32 bytes) and IV (16 bytes),
# both Base64-encoded, for use with encryptPII / decryptPII.
#
# Usage:
#   bash generate-pii-keys.sh              # print to terminal
#   bash generate-pii-keys.sh --env        # write to .env file (appends)
#   bash generate-pii-keys.sh --env-file <path>   # write to a specific file
# ---------------------------------------------------------------------------

set -euo pipefail

KEY_BYTES=32   # AES-256
IV_BYTES=16    # AES block size

SECRET_KEY=$(openssl rand -base64 $KEY_BYTES)
IV=$(openssl rand -base64 $IV_BYTES)

print_values() {
    echo ""
    echo "  PII_SECRET_KEY=${SECRET_KEY}"
    echo "  PII_IV=${IV}"
    echo ""
}

write_env() {
    local target="${1:-.env}"
    # Remove any existing PII_SECRET_KEY / PII_IV lines to avoid duplicates
    if [ -f "$target" ]; then
        grep -v '^PII_SECRET_KEY=' "$target" | grep -v '^PII_IV=' > "${target}.tmp" && mv "${target}.tmp" "$target"
    fi
    {
        echo "PII_SECRET_KEY=${SECRET_KEY}"
        echo "PII_IV=${IV}"
    } >> "$target"
    echo "[generate-pii-keys] Keys written to '${target}'"
}

# ── argument handling ────────────────────────────────────────────────────────
case "${1:-}" in
    --env)
        write_env ".env"
        ;;
    --env-file)
        if [ -z "${2:-}" ]; then
            echo "Error: --env-file requires a file path argument." >&2
            exit 1
        fi
        write_env "$2"
        ;;
    "")
        echo "[generate-pii-keys] Generated keys (store these securely):"
        print_values
        ;;
    *)
        echo "Usage: $0 [--env | --env-file <path>]" >&2
        exit 1
        ;;
esac
