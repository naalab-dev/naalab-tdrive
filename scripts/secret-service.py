"""Optional host Secret Service adapter. No file fallback or unlock prompt."""
import os
import sys

def main():
    import secretstorage
    operation, name, scope = sys.argv[1:]
    if name != "NVA_VAULT_KEY" or operation not in ("get", "create"):
        return 4
    os.fstat(3)
    connection = secretstorage.dbus_init()
    collection = secretstorage.Collection(connection)
    collection.ensure_not_locked()
    attrs = {"application": "naalab-drive", "key": name, "installation": scope}
    items = list(collection.search_items(attrs))
    if len(items) > 1:
        return 4
    if operation == "get":
        if not items:
            return 3
        if items[0].is_locked():
            return 4
        value = items[0].get_secret()
        return 0 if os.write(3, value) == len(value) else 4
    if items:
        return 5
    value = sys.stdin.buffer.read(45)
    if len(value) != 44:
        return 4
    collection.create_item("NAALab Drive vault", attrs, value, replace=False)
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        sys.exit(4)
