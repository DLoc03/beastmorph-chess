#!/usr/bin/env python3
"""Deploy Worker `beastmorph-online` lên Cloudflare qua API (v0.4).

Mô phỏng đúng cơ chế credential của custom.cloudflare/bin/cf.py: token được
dynamic_credentials gắn dạng surrogate và chỉ được thay bằng token thật cho
request tới api.cloudflare.com đã đăng ký. Token KHÔNG bao giờ nằm trong
env/dòng lệnh/log của script này.

Khác cf.py deploy (vốn gắn AI + KV cho chatbot hoi-loc), script này PUT
Worker kèm metadata Durable Objects:
  - bindings: [{type: durable_object_namespace, name: ROOMS, class_name: Room}]
  - migrations: {tag: v1, new_sqlite_classes: [Room]}  (tài khoản free → SQLite DO)
Sau khi PUT thành công, bật route workers.dev (POST .../subdomain enabled).

Dùng:
  python3 scripts/deploy-worker.py            # bundle sẵn ở worker/dist/worker.js
Yêu cầu bundle trước:
  npx esbuild worker/worker.ts --bundle --format=esm --platform=neutral \
      --target=es2022 --outfile=worker/dist/worker.js
"""
import json
import sys
import urllib.request
import uuid

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

BASE = "https://api.cloudflare.com/client/v4"
HOSTS = ["api.cloudflare.com"]
SCRIPT_NAME = "beastmorph-online"
WORKER_JS = "worker/dist/worker.js"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")


def call(method, path, body=None, content_type="application/json"):
    data = None
    headers = {}
    if body is not None:
        if content_type == "application/json":
            data = json.dumps(body).encode("utf-8")
        else:
            data = body
        headers["Content-Type"] = content_type
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    add_surrogate_to_request(req, "custom.cloudflare", allowed_hosts=HOSTS)
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as resp:
            return resp.status, read_json_response(resp)
    except urllib.error.HTTPError as e:
        try:
            payload = json.loads(e.read().decode("utf-8"))
        except Exception:
            payload = {"errors": [{"message": "unparseable error body"}]}
        return e.code, payload


def main():
    _, acc = call("GET", "/accounts?per_page=1")
    account_id = acc["result"][0]["id"]

    with open(WORKER_JS, "r", encoding="utf-8") as f:
        code = f.read()

    def build_body(with_migration: bool) -> bytes:
        metadata = {
            "main_module": "worker.js",
            "compatibility_date": "2025-01-01",
            "bindings": [
                {"type": "durable_object_namespace", "name": "ROOMS", "class_name": "Room"},
            ],
        }
        if with_migration:
            # Chỉ lần deploy ĐẦU TIÊN mới cần migration tạo class SQLite;
            # các lần sau gửi lại sẽ bị API từ chối (lỗi 10074).
            metadata["migrations"] = {"tag": "v1", "new_sqlite_classes": ["Room"]}
        boundary = "----cfdeploy" + uuid.uuid4().hex
        parts = []
        parts.append(
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"metadata\"; filename=\"metadata.json\"\r\nContent-Type: application/json\r\n\r\n".encode()
            + json.dumps(metadata).encode()
            + b"\r\n"
        )
        parts.append(
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"worker.js\"; filename=\"worker.js\"\r\nContent-Type: application/javascript+module\r\n\r\n".encode()
            + code.encode("utf-8")
            + b"\r\n"
        )
        parts.append(f"--{boundary}--\r\n".encode())
        return boundary, b"".join(parts)

    boundary, body = build_body(with_migration=True)
    status, payload = call(
        "PUT",
        f"/accounts/{account_id}/workers/scripts/{SCRIPT_NAME}",
        body,
        content_type=f"multipart/form-data; boundary={boundary}",
    )
    if not payload.get("success") and any(
        e.get("code") == 10074 for e in (payload.get("errors") or [])
    ):
        # Class Room đã tồn tại từ lần deploy đầu — thử lại không kèm migration.
        print("Migration v1 đã áp dụng trước đó (10074) — deploy lại không kèm migration.")
        boundary, body = build_body(with_migration=False)
        status, payload = call(
            "PUT",
            f"/accounts/{account_id}/workers/scripts/{SCRIPT_NAME}",
            body,
            content_type=f"multipart/form-data; boundary={boundary}",
        )
    print(json.dumps({
        "step": "put_script",
        "http": status,
        "success": payload.get("success"),
        "errors": payload.get("errors"),
        "result_id": (payload.get("result") or {}).get("id"),
    }, ensure_ascii=False, indent=1))
    if not payload.get("success"):
        sys.exit(1)

    # Bật route workers.dev cho script (cùng cách cf.py ghi nhận là gọi được).
    status, payload = call(
        "POST",
        f"/accounts/{account_id}/workers/scripts/{SCRIPT_NAME}/subdomain",
        {"enabled": True},
    )
    print(json.dumps({
        "step": "enable_subdomain",
        "http": status,
        "success": payload.get("success"),
        "errors": payload.get("errors"),
        "result": payload.get("result"),
    }, ensure_ascii=False, indent=1))
    if not payload.get("success"):
        sys.exit(1)


if __name__ == "__main__":
    main()
