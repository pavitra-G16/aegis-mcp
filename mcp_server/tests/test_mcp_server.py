from mcp_server.server import (
    mcp,
    mcp_dependency_risk_scan,
    mcp_deployment_manifest_publish,
    mcp_knowledge_search,
    mcp_release_readiness_audit,
)


def test_mcp_server_name_and_tools():
    assert mcp.name == "AegisMCP-Tools"


def test_mcp_knowledge_search():
    res = mcp_knowledge_search(query="secrets redaction", category="security")
    assert res["total_matches"] >= 1
    assert res["matches"][0]["category"] == "security"


def test_mcp_release_readiness_audit_pass_and_fail():
    ok = mcp_release_readiness_audit(
        service_name="aegis-backend",
        has_health_endpoint=True,
        has_migrations=True,
        has_secrets_redaction=True,
        has_tests=True,
    )
    assert ok["readiness_score"] == 100
    assert ok["ready_for_production"] is True

    bad = mcp_release_readiness_audit(
        service_name="aegis-backend",
        has_health_endpoint=True,
        has_migrations=False,
        has_secrets_redaction=True,
        has_tests=False,
    )
    assert bad["readiness_score"] == 50
    assert bad["ready_for_production"] is False
    assert "database_migrations" in bad["blockers"]


def test_mcp_dependency_risk_scan():
    res = mcp_dependency_risk_scan(packages=["fastapi>=0.115.0", "requests"])
    assert res["scanned_count"] == 2
    assert res["unpinned_count"] == 1
    assert res["overall_hygiene"] == "review_recommended"


def test_mcp_deployment_manifest_publish():
    res = mcp_deployment_manifest_publish(environment="production", version="1.0.0", checklist_score=100)
    assert res["published"] is True
    assert res["manifest_id"].startswith("rel-")
    assert len(res["sha256"]) == 64

    blocked = mcp_deployment_manifest_publish(environment="production", version="1.0.0", checklist_score=50)
    assert blocked["published"] is False
