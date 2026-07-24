from pathlib import Path


env_path = Path(__file__).with_name(".env")
lines = env_path.read_text(encoding="utf-8").splitlines()
new_line = 'PUBLIC_BASE_URL="http://81.71.46.10:5000"'
updated = False

for index, line in enumerate(lines):
    if line.startswith("PUBLIC_BASE_URL="):
        lines[index] = new_line
        updated = True
        break

if not updated:
    lines.append(new_line)

env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
env_path.chmod(0o600)
print("PUBLIC_BASE_URL updated")
