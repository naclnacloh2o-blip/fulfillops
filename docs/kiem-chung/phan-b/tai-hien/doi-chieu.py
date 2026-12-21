"""Đọc DOC-04/05 tại gốc repo. Ghi chú và cột truy vết được tách riêng."""

import json
import re
import subprocess
from pathlib import Path

docs = Path("docs/sprint-3")
tc = re.compile(r"TC-\d{3}\b")
req = re.compile(r"(?:UC-\d{2}|AC-\d{2}\.\d+|NFR-\d{2})\b")
expected = {f"TC-{i:03}" for i in range(1, 61)}


def read_rows(filename):
    for n, line in enumerate(
        (docs / filename).read_text(encoding="utf-8").splitlines(), 1
    ):
        if line.startswith("|"):
            yield n, [s.strip().strip("`") for s in line.strip("|").split("|")]


def read_cases(rows, left):
    result = {}
    for n, columns in rows:
        key = columns[0]
        if not tc.fullmatch(key):
            continue
        if key in result:
            raise ValueError(f"{key} trùng ở dòng {n}")
        refs = set(req.findall(columns[1] if left else " ".join(columns[1:3])))
        mentions = set(req.findall(" ".join(columns[2:]))) - refs if left else set()
        result[key] = (n, refs, mentions)
    if set(result) != expected:
        raise ValueError(
            f"Kiểm tra mã TC thiếu hoặc thừa: {sorted(set(result) ^ expected)}"
        )
    return result


tests = read_cases(read_rows("04-test-cases.md"), True)
rows = list(read_rows("05-traceability-matrix.md"))
matrix = read_cases(rows, False)
direct, notes, inverse = [], [], []
for code in sorted(expected):
    n, a, extra = tests[code]
    m, b, _ = matrix[code]
    if a != b:
        direct.append(
            dict(
                tc=code, line04=n, line05=m, only04=sorted(a - b), only05=sorted(b - a)
            )
        )
    if extra - b:
        notes.append(
            dict(
                tc=code,
                line04=n,
                line05=m,
                mentioned_outside_trace_column=sorted(extra - b),
            )
        )

# Kiểm riêng bảng UC/NFR -> TC của DOC-05 so với bảng ngược TC -> UC/NFR.
seen = set()
for n, cells in rows:
    if re.fullmatch(r"NFR-\d{2}", cells[0]):
        ref = cells[0]
    elif len(cells) == 8 and cells[0].startswith("**") and cells[4].startswith("UC-"):
        ref = cells[4].split("`")[0]
    else:
        continue
    seen.add(ref)
    forward = set(tc.findall(cells[-1]))
    backward = {k for k, (_, codes, _) in matrix.items() if ref in codes}
    if forward != backward:
        inverse.append(
            dict(
                ref=ref,
                line05=n,
                only_forward=sorted(forward - backward),
                only_reverse=sorted(backward - forward),
            )
        )
if len(seen) != 37:
    raise ValueError(
        f"Cần kiểm tra cấu trúc DOC-05, đọc được {len(seen)}/37 mã UC và NFR."
    )
print(
    json.dumps(
        dict(
            commit=subprocess.check_output(
                ["git", "rev-parse", "HEAD"], text=True
            ).strip(),
            doc04=len(tests),
            doc05=len(matrix),
            trace_columns=direct,
            outside_trace_columns=notes,
            doc05_forward_reverse=inverse,
            note="So mã ghi rõ trong bảng, không tự mở rộng khoảng mã viết tắt. Đọc ngữ cảnh và assertion trước khi kết luận.",
        ),
        ensure_ascii=False,
        indent=2,
    )
)
