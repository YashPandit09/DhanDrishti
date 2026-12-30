"""Check the offline pip-audit report. The API dependency audit has no exceptions."""

import json
import sys
from pathlib import Path


def check(report: dict, status: int) -> None:
    dependencies = report["dependencies"]
    if not dependencies or status not in (0, 1):
        raise SystemExit("Incomplete training audit")
    findings = 0
    failures = []
    for dep in dependencies:
        if dep.get("skip_reason") or not isinstance(dep.get("vulns"), list):
            raise SystemExit("Unaudited training dependency")
        for vuln in dep["vulns"]:
            findings += 1
            finding = (dep["name"], dep["version"], vuln["id"])
            # See SECURITY.md and test_lightgbm_never_loads_a_text_model.
            if finding == ("lightgbm", "4.7.0", "CVE-2026-92786") and vuln.get("fix_versions") == []:
                print(
                    "::warning::LightGBM 4.7.0 CVE-2026-92786 (offline only, text loading prohibited). See SECURITY.md"
                )
            else:
                failures.append(" ".join(finding))
    if status != int(findings > 0):
        raise SystemExit("pip-audit exit status disagrees with the training report")
    if failures:
        raise SystemExit("Training dependency vulnerabilities\n" + "\n".join(failures))


if __name__ == "__main__":
    check(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), int(sys.argv[2]))
