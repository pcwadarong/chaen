"""같은 리그와 얼굴 세트를 쓰는 의상·헤어 변형을 새 폴더로 내보낸다."""

import argparse
import base64
import html
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
FACES = "ABC"


def embed_models(folder):
    """GLB를 버퍼 뷰 경계에서 나눠 같은 텍스처와 동작은 HTML에 한 번만 넣는다."""
    chunks = {}
    labels = {}
    for label in FACES:
        raw = (folder / f"gallery-{label}.glb").read_bytes()
        end = 20 + int.from_bytes(raw[12:16], "little")
        document = json.loads(raw[20:end])
        # BIN 청크의 헤더 8바이트와 뷰 사이의 패딩까지 포함해야 원본을 복원할 수 있다.
        offsets = {0, end + 8, len(raw)}
        for view in document["bufferViews"]:
            source = view.get("extensions", {}).get("EXT_meshopt_compression", view)
            if source["buffer"] == 0:
                offsets.add(end + 8 + source.get("byteOffset", 0))
        bounds = sorted(offsets)
        labels[label] = [
            chunks.setdefault(raw[a:b], len(chunks)) for a, b in zip(bounds, bounds[1:])
        ]

    buffers = [base64.b64encode(chunk).decode("ascii") for chunk in chunks]
    data = json.dumps({"buffers": buffers, "labels": labels})
    template = (ROOT / "preview.html").read_text(encoding="utf-8")
    start = 'id=&quot;asset&quot;&gt;'
    end_tag = '&lt;/script&gt;'
    if template.count(start) != 1:
        raise ValueError("미리보기의 모델 데이터 영역을 확인하세요.")
    a = template.index(start) + len(start)
    b = template.index(end_tag, a)
    return template[:a] + html.escape(data) + template[b:]


def main():
    """Blender 원본을 보존하고, 모든 조합을 만든 뒤 결과 네 파일만 새 폴더에 남긴다."""
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("output", type=Path, help="새로 만들 결과 폴더")
    args.add_argument("--source", type=Path, default=ROOT / "gallery-motion.blend")
    options = args.parse_args()
    out = options.output.resolve()
    if out.exists():
        args.error("기존 폴더는 덮어쓸 수 없어요. 새 경로를 지정하세요.")
    source = options.source.resolve(strict=True)
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        subprocess.run(
            ["blender", "-b", "--factory-startup", source, "--python-exit-code", "1",
             "-P", ROOT / "export.py", "--", folder],
            check=True,
        )
        subprocess.run(["node", ROOT / "pack.mjs", folder], check=True)
        preview = embed_models(folder)
        out.mkdir(parents=True)
        for label in FACES:
            shutil.copyfile(folder / f"gallery-{label}.glb", out / f"gallery-{label}.glb")
        (out / "preview.html").write_text(preview, encoding="utf-8")
    print(out)


if __name__ == "__main__":
    main()
