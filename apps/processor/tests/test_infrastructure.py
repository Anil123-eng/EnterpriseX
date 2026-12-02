"""
Assessment 09 - Docker Infrastructure Tests

Validates the docker-compose.yml configuration for:
- Required services (postgres, redis, api, processor, web, nginx)
- Health checks on infrastructure services
- Dependency ordering with service_healthy conditions
- Named volumes for persistent data
- Custom private network for service isolation
- No hardcoded secrets (env var substitution)
- Dockerfiles present for each buildable service
"""

import os
import yaml

TEST_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.join(TEST_DIR, "..", "..", "..")
COMPOSE_FILE = os.path.join(PROJECT_ROOT, "docker-compose.yml")


def load_compose():
    with open(COMPOSE_FILE, "r") as f:
        return yaml.safe_load(f)


class TestDockerComposeStructure:
    """Test the overall structure of docker-compose.yml"""

    def test_compose_is_valid_yaml(self):
        compose = load_compose()
        assert compose is not None
        assert "services" in compose
        assert "networks" in compose
        assert "volumes" in compose

    def test_required_services_defined(self):
        compose = load_compose()
        services = compose["services"]
        required = ["postgres", "redis", "api", "processor", "web", "nginx"]
        for svc in required:
            assert svc in services, f"Missing required service: {svc}"

    def test_postgres_has_healthcheck(self):
        compose = load_compose()
        pg = compose["services"]["postgres"]
        assert "healthcheck" in pg, "PostgreSQL missing healthcheck"
        assert "test" in pg["healthcheck"]
        healthcheck_cmd = " ".join(pg["healthcheck"]["test"])
        assert "pg_isready" in healthcheck_cmd

    def test_redis_has_healthcheck(self):
        compose = load_compose()
        redis = compose["services"]["redis"]
        assert "healthcheck" in redis, "Redis missing healthcheck"
        assert "test" in redis["healthcheck"]
        healthcheck_cmd = " ".join(redis["healthcheck"]["test"])
        assert "redis-cli" in healthcheck_cmd

    def test_api_depends_on_healthy_services(self):
        compose = load_compose()
        api = compose["services"]["api"]
        assert "depends_on" in api, "API missing depends_on"
        deps = api["depends_on"]
        assert "postgres" in deps, "API not depending on postgres"
        assert "redis" in deps, "API not depending on redis"
        assert deps["postgres"]["condition"] == "service_healthy"
        assert deps["redis"]["condition"] == "service_healthy"

    def test_processor_depends_on_healthy_services(self):
        compose = load_compose()
        proc = compose["services"]["processor"]
        assert "depends_on" in proc, "Processor missing depends_on"
        deps = proc["depends_on"]
        assert "postgres" in deps, "Processor not depending on postgres"
        assert "redis" in deps, "Processor not depending on redis"
        assert deps["postgres"]["condition"] == "service_healthy"
        assert deps["redis"]["condition"] == "service_healthy"

    def test_custom_network_defined(self):
        compose = load_compose()
        networks = compose.get("networks", {})
        assert "enterprisex-net" in networks, "Custom network enterprisex-net not defined"
        assert networks["enterprisex-net"]["driver"] == "bridge"

    def test_all_services_on_custom_network(self):
        compose = load_compose()
        services = compose["services"]
        for svc_name, svc in services.items():
            assert "networks" in svc, f"Service {svc_name} missing networks config"
            assert "enterprisex-net" in svc["networks"], f"Service {svc_name} not on enterprisex-net"

    def test_postgres_persistent_volume(self):
        compose = load_compose()
        pg = compose["services"]["postgres"]
        volumes = pg.get("volumes", [])
        assert any("postgres_data" in v for v in volumes), "PostgreSQL missing persistent volume"

    def test_redis_persistent_volume(self):
        compose = load_compose()
        redis = compose["services"]["redis"]
        volumes = redis.get("volumes", [])
        assert any("redis_data" in v for v in volumes), "Redis missing persistent volume"

    def test_volumes_section_defined(self):
        compose = load_compose()
        volumes = compose.get("volumes", {})
        assert "postgres_data" in volumes, "postgres_data volume not defined"
        assert "redis_data" in volumes, "redis_data volume not defined"

    def test_no_hardcoded_jwt_secret(self):
        compose = load_compose()
        api = compose["services"]["api"]
        env = api.get("environment", [])
        env_str = "\n".join(env) if isinstance(env, list) else str(env)
        assert "${JWT_SECRET}" in env_str, "JWT_SECRET not using env var substitution"


class TestDockerfilesExist:
    """Test that Dockerfiles exist for each buildable service"""

    def test_api_dockerfile_exists(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", "Dockerfile")
        assert os.path.isfile(path), "API Dockerfile missing"

    def test_processor_dockerfile_exists(self):
        path = os.path.join(TEST_DIR, "..", "Dockerfile")
        assert os.path.isfile(path), "Processor Dockerfile missing"

    def test_web_dockerfile_exists(self):
        path = os.path.join(PROJECT_ROOT, "apps", "web", "Dockerfile")
        assert os.path.isfile(path), "Web Dockerfile missing"

    def test_api_dockerfile_exposes_port(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", "Dockerfile")
        with open(path, "r") as f:
            content = f.read()
        assert "EXPOSE" in content
        assert "4000" in content

    def test_processor_dockerfile_exposes_port(self):
        path = os.path.join(TEST_DIR, "..", "Dockerfile")
        with open(path, "r") as f:
            content = f.read()
        assert "EXPOSE" in content
        assert "8000" in content

    def test_web_dockerfile_exposes_port(self):
        path = os.path.join(PROJECT_ROOT, "apps", "web", "Dockerfile")
        with open(path, "r") as f:
            content = f.read()
        assert "EXPOSE" in content
        assert "3000" in content


class TestDockerignoreFiles:
    """Test that .dockerignore files exist to exclude sensitive files"""

    def test_api_dockerignore_exists(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", ".dockerignore")
        assert os.path.isfile(path), "API .dockerignore missing"

    def test_processor_dockerignore_exists(self):
        path = os.path.join(TEST_DIR, "..", ".dockerignore")
        assert os.path.isfile(path), "Processor .dockerignore missing"

    def test_web_dockerignore_exists(self):
        path = os.path.join(PROJECT_ROOT, "apps", "web", ".dockerignore")
        assert os.path.isfile(path), "Web .dockerignore missing"

    def test_dockerignore_excludes_env(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", ".dockerignore")
        with open(path, "r") as f:
            content = f.read()
        assert ".env" in content

    def test_dockerignore_excludes_node_modules(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", ".dockerignore")
        with open(path, "r") as f:
            content = f.read()
        assert "node_modules" in content

    def test_dockerignore_excludes_git(self):
        path = os.path.join(PROJECT_ROOT, "apps", "api", ".dockerignore")
        with open(path, "r") as f:
            content = f.read()
        assert ".git" in content
