import pytest

from pipeline.audit import check


def test_offline_advisory_is_reported_and_expires_when_fix_is_available(capsys):
    advisory = {"id": "CVE-2026-92786", "fix_versions": []}
    dep = {"name": "lightgbm", "version": "4.7.0", "vulns": [advisory]}
    report = {"dependencies": [dep]}
    check(report, 1)
    assert "::warning::" in capsys.readouterr().out
    for change in ({"name": "other"}, {"version": "4.8.0"}, {"skip_reason": "unavailable"}):
        with pytest.raises(SystemExit):
            check({"dependencies": [dep | change]}, 1)
    for issue in ({"id": "another"}, advisory | {"fix_versions": ["4.7.1"]}):
        with pytest.raises(SystemExit):
            check({"dependencies": [dep | {"vulns": [advisory, issue]}]}, 1)


def test_audit_cannot_pass_on_tool_failure_or_empty_output():
    clean = {"dependencies": [{"name": "numpy", "version": "2.5.4", "vulns": []}]}
    check(clean, 0)
    for report, status in ((clean, 1), (clean, 2), ({"dependencies": []}, 0)):
        with pytest.raises(SystemExit):
            check(report, status)
