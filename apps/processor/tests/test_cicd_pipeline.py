"""
CI/CD Pipeline Validation Tests - Assessment 11

Tests the CI/CD infrastructure including:
- GitHub Actions workflow structure and required stages
- Environment configuration files (staging/production)
- Dockerfile security best practices
- Migration sequencing validation
- docker-compose.yml health checks and dependencies
- CODEOWNERS domain coverage
- No hardcoded secrets in configuration files
"""

import os
import re
import yaml
import json

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))


def _read(path):
    full = os.path.join(REPO_ROOT, path)
    with open(full, "r", encoding="utf-8") as f:
        return f.read()


def _load_yaml(path):
    content = _read(path)
    return yaml.safe_load(content)


class TestCICDWorkflow:
    """Test the GitHub Actions CI/CD workflow."""

    def test_ci_workflow_exists(self):
        """CI workflow file must exist."""
        assert os.path.exists(os.path.join(REPO_ROOT, ".github", "workflows", "ci.yml"))

    def test_ci_workflow_valid_yaml(self):
        """CI workflow must be valid YAML."""
        workflow = _load_yaml(os.path.join(REPO_ROOT, ".github", "workflows", "ci.yml"))
        assert workflow is not None
        assert "name" in workflow
        # PyYAML parses 'on:' as boolean True
        assert True in workflow or "on" in workflow
        assert "jobs" in workflow

    def test_ci_has_required_stages(self):
        """CI workflow must have all required pipeline stages."""
        workflow = _load_yaml(os.path.join(REPO_ROOT, ".github", "workflows", "ci.yml"))
        jobs = workflow["jobs"]
        required_stages = [
            "lint",
            "typecheck",
            "test-api-unit",
            "test-api-integration",
            "test-contracts",
            "test-migrations",
            "security",
            "deploy-check",
            "deploy-staging",
        ]
        for stage in required_stages:
            assert stage in jobs, f"Missing required CI stage: {stage}"

    def test_ci_dependency_chain(self):
        """CI stages must form a proper dependency chain."""
        workflow = _load_yaml(os.path.join(REPO_ROOT, ".github", "workflows", "ci.yml"))
        jobs = workflow["jobs"]

        # lint has no deps
        assert "needs" not in jobs["lint"] or jobs["lint"]["needs"] is None

        # typecheck depends on lint
        assert jobs["typecheck"].get("needs") == "lint"

        # test-api-unit depends on typecheck
        assert jobs["test-api-unit"].get("needs") == "typecheck"

        # test-api-integration depends on test-api-unit
        assert jobs["test-api-integration"].get("needs") == "test-api-unit"

        # test-contracts depends on test-api-integration
        assert jobs["test-contracts"].get("needs") == "test-api-integration"

        # test-migrations depends on typecheck
        assert jobs["test-migrations"].get("needs") == "typecheck"

        # security depends on typecheck
        assert jobs["security"].get("needs") == "typecheck"

        # deploy-check depends on security, test-contracts, test-migrations
        deploy_needs = jobs["deploy-check"].get("needs", [])
        if isinstance(deploy_needs, str):
            deploy_needs = [deploy_needs]
        assert "security" in deploy_needs
        assert "test-contracts" in deploy_needs
        assert "test-migrations" in deploy_needs

        # deploy-staging depends on deploy-check
        assert jobs["deploy-staging"].get("needs") == "deploy-check"

    def test_ci_production_gate(self):
        """Production deployment must require manual approval."""
        workflow = _load_yaml(os.path.join(REPO_ROOT, ".github", "workflows", "ci.yml"))
        prod_job = workflow["jobs"]["deploy-production"]
        assert "environment" in prod_job
        assert prod_job["environment"]["name"] == "production"


class TestEnvironmentConfiguration:
    """Test environment configuration files."""

    def test_env_example_exists(self):
        """.env.example must exist."""
        assert os.path.exists(os.path.join(REPO_ROOT, ".env.example"))

    def test_env_staging_example_exists(self):
        """.env.staging.example must exist."""
        assert os.path.exists(os.path.join(REPO_ROOT, ".env.staging.example"))

    def test_env_production_example_exists(self):
        """.env.production.example must exist."""
        assert os.path.exists(os.path.join(REPO_ROOT, ".env.production.example"))

    def test_env_example_no_hardcoded_secrets(self):
        """.env.example must not contain hardcoded production secrets."""
        content = _read(".env.example")
        # JWT_SECRET should be a placeholder
        assert "change-me-in-production" in content or "${" in content

    def test_env_staging_uses_variable_substitution(self):
        """Staging env must use variable substitution for secrets."""
        content = _read(".env.staging.example")
        assert "${STAGING_JWT_SECRET}" in content
        assert "${STAGING_DB_PASSWORD}" in content
        assert "${STAGING_REDIS_PASSWORD}" in content

    def test_env_production_uses_variable_substitution(self):
        """Production env must use variable substitution for secrets."""
        content = _read(".env.production.example")
        assert "${PROD_JWT_SECRET}" in content
        assert "${PROD_DB_PASSWORD}" in content
        assert "${PROD_REDIS_PASSWORD}" in content

    def test_env_files_not_committed(self):
        """Actual .env files must not be committed (only .example templates)."""
        for env_file in [".env", ".env.staging", ".env.production"]:
            assert not os.path.exists(os.path.join(REPO_ROOT, env_file)), f"{env_file} should not exist"


class TestDockerfileSecurity:
    """Test Dockerfile security best practices."""

    def test_api_dockerfile_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, "apps", "api", "Dockerfile"))

    def test_processor_dockerfile_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, "apps", "processor", "Dockerfile"))

    def test_web_dockerfile_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, "apps", "web", "Dockerfile"))

    def test_no_insecure_add_http(self):
        """Dockerfiles must not use ADD with http URLs."""
        for df in ["apps/api/Dockerfile", "apps/processor/Dockerfile", "apps/web/Dockerfile"]:
            content = _read(df)
            assert not re.search(r"ADD\s+http", content, re.IGNORECASE), f"Insecure ADD http in {df}"

    def test_no_chmod_777(self):
        """Dockerfiles must not use chmod 777."""
        for df in ["apps/api/Dockerfile", "apps/processor/Dockerfile", "apps/web/Dockerfile"]:
            content = _read(df)
            assert "chmod 777" not in content, f"Insecure chmod 777 in {df}"

    def test_dockerfiles_use_non_root(self):
        """Dockerfiles should use non-root user or alpine base images."""
        for df in ["apps/api/Dockerfile", "apps/processor/Dockerfile", "apps/web/Dockerfile"]:
            content = _read(df)
            assert "alpine" in content or "slim" in content or "USER" in content, f"{df} should use minimal base image or non-root user"


class TestMigrationSequencing:
    """Test database migration sequencing."""

    def test_migrations_directory_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, "packages", "db", "migrations"))

    def test_migration_files_have_version_prefix(self):
        migration_dir = os.path.join(REPO_ROOT, "packages", "db", "migrations")
        files = [f for f in os.listdir(migration_dir) if f.endswith(".sql")]
        assert len(files) > 0, "At least one migration file required"
        for f in files:
            assert re.match(r"^\d+_", f), f"Migration {f} missing version prefix"

    def test_migration_sequential_no_gaps(self):
        migration_dir = os.path.join(REPO_ROOT, "packages", "db", "migrations")
        files = [f for f in os.listdir(migration_dir) if f.endswith(".sql")]
        versions = []
        for f in files:
            m = re.match(r"^(\d+)_", f)
            versions.append(int(m.group(1)))
        versions.sort()
        for i, v in enumerate(versions):
            assert v == i + 1, f"Migration gap: expected {i + 1}, found {v}"

    def test_migrate_ts_validates_sequence(self):
        """migrate.ts must exist and validate migration sequence."""
        assert os.path.exists(os.path.join(REPO_ROOT, "packages", "db", "migrate.ts"))
        content = _read("packages/db/migrate.ts")
        assert "validateMigrationSequence" in content
        assert "sequential" in content.lower() or "gap" in content.lower()


class TestDockerCompose:
    """Test docker-compose.yml infrastructure."""

    def test_docker_compose_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, "docker-compose.yml"))

    def test_docker_compose_valid(self):
        compose = _load_yaml("docker-compose.yml")
        assert "services" in compose
        assert "networks" in compose

    def test_required_services(self):
        compose = _load_yaml("docker-compose.yml")
        services = compose["services"]
        required = ["postgres", "redis", "api", "processor", "web"]
        for svc in required:
            assert svc in services, f"Missing required service: {svc}"

    def test_health_checks_defined(self):
        compose = _load_yaml("docker-compose.yml")
        services = compose["services"]
        # Postgres and Redis must have healthchecks
        assert "healthcheck" in services["postgres"], "postgres missing healthcheck"
        assert "healthcheck" in services["redis"], "redis missing healthcheck"

    def test_service_healthy_dependencies(self):
        compose = _load_yaml("docker-compose.yml")
        services = compose["services"]
        # API must depend on postgres and redis with service_healthy condition
        api_deps = services["api"].get("depends_on", {})
        assert api_deps.get("postgres", {}).get("condition") == "service_healthy", "api postgres dep must use service_healthy"
        assert api_deps.get("redis", {}).get("condition") == "service_healthy", "api redis dep must use service_healthy"

    def test_no_hardcoded_secrets_in_compose(self):
        """docker-compose.yml must use variable substitution for secrets."""
        content = _read("docker-compose.yml")
        # JWT_SECRET should use ${} substitution
        assert "JWT_SECRET=${JWT_SECRET}" in content, "JWT_SECRET must use variable substitution"


class TestCodeowners:
    """Test CODEOWNERS domain coverage."""

    def test_codeowners_exists(self):
        assert os.path.exists(os.path.join(REPO_ROOT, ".github", "CODEOWNERS"))

    def test_codeowners_has_domain_owners(self):
        content = _read(".github/CODEOWNERS")
        required_owners = [
            "@enterprisex-core",
            "@enterprisex-dba",
            "@enterprisex-backend",
            "@enterprisex-frontend",
            "@enterprisex-devops",
            "@enterprisex-architecture",
        ]
        for owner in required_owners:
            assert owner in content, f"Missing CODEOWNERS entry: {owner}"

    def test_codeowners_covers_ci_workflows(self):
        content = _read(".github/CODEOWNERS")
        assert "/.github/workflows/" in content

    def test_codeowners_covers_database(self):
        content = _read(".github/CODEOWNERS")
        assert "/packages/db/" in content


class TestNoSecretsCommitted:
    """Test that no secrets are committed to the repository."""

    def test_env_not_in_git(self):
        """Verify .env is not tracked by git."""
        import subprocess
        result = subprocess.run(
            ["git", "ls-files", "--error-unmatch", ".env"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
        )
        # .env should NOT be tracked (exit code != 0 means not tracked)
        assert result.returncode != 0, ".env should not be tracked by git"

    def test_no_aws_keys_in_repo(self):
        """No AWS access keys should be committed."""
        import subprocess
        result = subprocess.run(
            ["git", "grep", "-E", "AKIA[0-9A-Z]{16}"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
        )
        assert result.returncode != 0, "No AWS access keys should be committed"
