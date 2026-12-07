import json
import os
import pathlib
import subprocess

base = pathlib.Path(os.environ["TARGET"])
pb = os.environ["PB"]

secret_file = base / "data/rotation.json"

credentials = json.loads(
    secret_file.read_text()
)

env = dict(os.environ)

env["DOMAIN_ADMIN_ID"] = credentials["admin_id"]
env["DOMAIN_ADMIN_PASSWORD"] = credentials["admin_password"]

subprocess.run(
    [
        pb,
        "migrate",
        "up",
        "--dir=" + str(base / "data"),
        "--hooksDir=" + str(base / "hooks-empty"),
        "--migrationsDir=" + str(base / "migrations")
    ],
    env=env,
    check=True,
    timeout=90
)

secret_file.unlink()

print("ROTACAO CONCLUIDA SEM EXPOR SENHAS")
